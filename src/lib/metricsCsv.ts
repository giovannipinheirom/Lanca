// Leitura dos relatórios do Gerenciador de Anúncios (Meta) e da Utmify (seção 5, "Resultados").
// Os dois exportam CSV com nomes de coluna que mudam com o idioma e a versão, então o app reconhece os nomes
// mais comuns e deixa o cliente corrigir o mapeamento antes de gravar. Números em formato brasileiro ou americano.
import type { MetricRow } from "./economics";

export type MetricField = "data" | "anuncio" | "gasto" | "impressoes" | "cliques" | "checkouts" | "vendas" | "receita";
export type Source = MetricRow["fonte"];

export const FIELD_LABEL: Record<MetricField, string> = {
  data: "Data",
  anuncio: "Anúncio",
  gasto: "Valor gasto",
  impressoes: "Impressões",
  cliques: "Cliques no link",
  checkouts: "Checkouts iniciados",
  vendas: "Vendas",
  receita: "Receita / faturamento",
};

// Nomes reconhecidos (sem acento e em minúsculas), do mais específico para o mais genérico
const SYNONYMS: Record<MetricField, string[]> = {
  data: ["dia", "data", "inicio dos relatorios", "date", "day", "data da venda", "data de aprovacao"],
  anuncio: ["nome do anuncio", "anuncio", "ad name", "utm_content", "utm content", "criativo", "conjunto de anuncios"],
  gasto: ["valor usado (brl)", "valor usado", "valor gasto", "gasto", "investimento", "amount spent (brl)", "amount spent", "spend"],
  impressoes: ["impressoes", "impressions"],
  cliques: ["cliques no link", "link clicks", "cliques", "clicks"],
  checkouts: ["finalizacoes de compra iniciadas", "checkouts iniciados", "checkouts", "inicializacoes de checkout", "ic", "checkouts initiated"],
  vendas: ["compras", "vendas aprovadas", "vendas", "purchases", "results", "resultados"],
  receita: ["valor de conversao de compras", "faturamento liquido", "faturamento", "receita", "purchases conversion value", "valor das vendas"],
};

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Separa um CSV (vírgula, ponto e vírgula ou tab), respeitando aspas. */
export function parseCsv(text: string): string[][] {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? "";
  const counts = [",", ";", "\t"].map((d) => [d, firstLine.split(d).length] as const);
  const sep = counts.sort((a, b) => b[1] - a[1])[0][0];
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (quoted) {
      if (c === '"' && clean[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === sep) { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && clean[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** Número em "1.234,56", "1,234.56", "R$ 12,90", "12.5%" etc. Vazio ou traço = 0. */
export function parseNumber(raw: string, integer = false): number | null {
  let s = raw.replace(/R\$|BRL|%|\s/gi, "").trim();
  if (!s || s === "-" || s === "—") return 0;
  // Contagens (impressões, cliques, vendas) não têm casas decimais: ponto e vírgula são milhar
  if (integer) s = s.replace(/[.,]/g, "");
  // "1.234" ou "12.345.678" sem vírgula: milhar no formato brasileiro
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", "."); // 1.234,56
  else if (lastDot > lastComma && lastComma >= 0) s = s.replace(/,/g, ""); // 1,234.56
  else if (lastComma >= 0 && lastDot < 0) s = s.replace(",", "."); // 12,5
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Data em AAAA-MM-DD a partir de "2026-11-05", "05/11/2026" ou "05/11/2026 14:00". */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

export type Mapping = Partial<Record<MetricField, number>>; // campo -> índice da coluna

/** Adivinha o mapeamento pelos nomes das colunas. */
export function guessMapping(header: string[]): Mapping {
  const h = header.map(norm);
  const map: Mapping = {};
  const used = new Set<number>();
  for (const field of Object.keys(SYNONYMS) as MetricField[]) {
    for (const syn of SYNONYMS[field]) {
      const i = h.findIndex((c, idx) => !used.has(idx) && (c === syn || c.startsWith(`${syn} `) || c.startsWith(`${syn}(`)));
      if (i >= 0) { map[field] = i; used.add(i); break; }
    }
  }
  return map;
}

export interface ParsedMetrics {
  rows: MetricRow[];
  errors: { line: number; message: string }[];
  /** Linhas ignoradas por serem total do relatório ou vazias. */
  skipped: number;
}

/**
 * Converte o CSV em linhas do teste, somando linhas repetidas do mesmo dia e anúncio.
 * Data obrigatória (sem data não dá para casar com o período do teste); o resto vazio conta como 0.
 */
export function toMetricRows(table: string[][], mapping: Mapping, fonte: Source): ParsedMetrics {
  const errors: ParsedMetrics["errors"] = [];
  let skipped = 0;
  if (mapping.data === undefined) return { rows: [], errors: [{ line: 1, message: "Escolha a coluna da data." }], skipped };
  const acc = new Map<string, MetricRow>();
  table.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (f: MetricField) => (mapping[f] === undefined ? "" : (cells[mapping[f]!] ?? ""));
    const rawDate = get("data");
    if (!rawDate.trim() || /^total/i.test(norm(cells[0] ?? ""))) { skipped++; return; }
    const data = parseDate(rawDate);
    if (!data) { errors.push({ line, message: `data "${rawDate}" não reconhecida (use 05/11/2026 ou 2026-11-05)` }); return; }
    const nums = {} as Record<"gasto" | "impressoes" | "cliques" | "checkouts" | "vendas" | "receita", number>;
    for (const f of ["gasto", "impressoes", "cliques", "checkouts", "vendas", "receita"] as const) {
      const n = parseNumber(get(f), f !== "gasto" && f !== "receita");
      if (n == null || n < 0) { errors.push({ line, message: `${FIELD_LABEL[f].toLowerCase()} "${get(f)}" não é um número` }); return; }
      nums[f] = n;
    }
    const anuncio = get("anuncio").trim().slice(0, 300);
    const key = `${data}|${anuncio}`;
    const prev = acc.get(key);
    acc.set(key, {
      fonte, data, anuncio,
      gasto: Math.round(((prev?.gasto ?? 0) + nums.gasto) * 100) / 100,
      impressoes: (prev?.impressoes ?? 0) + Math.round(nums.impressoes),
      cliques: (prev?.cliques ?? 0) + Math.round(nums.cliques),
      checkouts: (prev?.checkouts ?? 0) + Math.round(nums.checkouts),
      vendas: (prev?.vendas ?? 0) + Math.round(nums.vendas),
      receita: Math.round(((prev?.receita ?? 0) + nums.receita) * 100) / 100,
    });
  });
  return { rows: [...acc.values()], errors, skipped };
}
