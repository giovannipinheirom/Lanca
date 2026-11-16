// Radar de ofertas (seções 6 e 14.6 do plano): leitura do CSV da mineração e contas do radar.
// Funções puras, testadas em radar.test.ts. O banco faz as mesmas contas na view radar_offers;
// o modo demonstração usa computeRadarOffers, que repete a view.

export const RADAR_HEADER = [
  "data", "oferta", "anunciante", "page_id", "nicho", "anuncios_ativos",
  "familias_vivas", "variantes_14d", "idade_dias", "preco", "link_ad_library",
] as const;
/** Colunas opcionais no fim (16/11/2026): um anúncio da oferta na Biblioteca e o site de destino dele. */
export const RADAR_HEADER_EXTRA = ["link_anuncio", "url_destino"] as const;
export const RADAR_HEADER_FULL = [...RADAR_HEADER, ...RADAR_HEADER_EXTRA] as const;

export const AD_LIBRARY_PREFIX = "https://www.facebook.com/ads/library/";

export interface RadarRow {
  data: string; // AAAA-MM-DD
  oferta: string;
  anunciante: string;
  page_id: string;
  nicho: string;
  anuncios_ativos: number;
  familias_vivas: number | null;
  variantes_14d: number | null;
  idade_dias: number | null;
  preco: number | null;
  link_ad_library: string;
  link_anuncio?: string | null;
  url_destino?: string | null;
}

export interface RadarSnapshot extends RadarRow {
  offer_key: string;
}

// Uma linha por oferta, com a leitura mais recente (mesmas colunas da view radar_offers)
export interface RadarOffer {
  offer_key: string;
  oferta: string;
  anunciante: string;
  page_id: string;
  nicho: string;
  link_ad_library: string;
  ultima_data: string;
  anuncios_ativos: number;
  familias_vivas: number | null;
  variantes_14d: number | null;
  idade_dias: number | null;
  preco: number | null;
  anterior_data: string | null;
  anterior_ativos: number | null;
  variacao: number | null;
  variacao_pct: number | null;
  primeira_data: string;
  nova: boolean;
  sumiu: boolean;
  link_anuncio?: string | null; // o mais recente que veio na mineração
  url_destino?: string | null;
}

/** Minha lista (0031): oferta do radar que o cliente acompanha, com status e nota. */
export type WatchStatus = "acompanhando" | "testando" | "descartada";
export const WATCH_LABEL: Record<WatchStatus, string> = { acompanhando: "Acompanhando", testando: "Testando", descartada: "Descartada" };
export interface RadarWatch {
  offer_key: string;
  status: WatchStatus;
  nota: string;
  created_at: string;
  updated_at: string;
}

export interface RadarStatus {
  last_date: string | null;
  last_upload: string | null;
  offers: number;
}

export interface MiningRun {
  id: string;
  file_name: string;
  notes: string;
  rows_count: number;
  min_date: string | null;
  max_date: string | null;
  created_at: string;
}

export interface CsvError {
  line: number; // linha do arquivo (1 = cabeçalho)
  message: string;
}

/** Chave da oferta: page_id + nome (igual à coluna gerada offer_key do banco). */
export const offerKey = (pageId: string, oferta: string) => `${pageId}:${oferta.trim().toLowerCase()}`;

/** Data AAAA-MM-DD escrita por extenso em português (meio-dia, para não mudar de dia pelo fuso). */
export const fmtDay = (d: string | null, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }) =>
  d ? new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", opts) : "—";

/** Data local em AAAA-MM-DD. */
export function isoDate(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// Separa o CSV em registros, respeitando campos entre aspas (com vírgula ou quebra de linha dentro)
function splitCsv(text: string): { fields: string[]; line: number }[] {
  const out: { fields: string[]; line: number }[] = [];
  let field = "";
  let fields: string[] = [];
  let quoted = false;
  let line = 1;
  let startLine = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else { if (c === "\n") line++; field += c; }
      continue;
    }
    if (c === '"' && field === "") quoted = true;
    else if (c === ",") { fields.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      fields.push(field);
      out.push({ fields, line: startLine });
      fields = []; field = ""; line++; startLine = line;
    } else field += c;
  }
  if (field !== "" || fields.length) { fields.push(field); out.push({ fields, line: startLine }); }
  return out.filter((r) => !(r.fields.length === 1 && r.fields[0].trim() === ""));
}

const INT = /^\d+$/;
const DECIMAL = /^\d+(\.\d{1,2})?$/;
const BOM = String.fromCharCode(0xfeff); // marca que o Excel põe no início do UTF-8

/**
 * Lê o CSV da mineração no contrato da seção 14.6: cabeçalho exato, vírgula, UTF-8, ponto decimal.
 * Obrigatórias: data (não futura), oferta, anunciante, page_id (só dígitos), anuncios_ativos e
 * link_ad_library (só da Biblioteca de Anúncios). O resto pode vir vazio.
 * Devolve as linhas válidas e os erros por linha; quem chama mostra a prévia e só grava depois da confirmação.
 */
export function parseRadarCsv(text: string, today: Date = new Date()): { rows: RadarRow[]; errors: CsvError[] } {
  const records = splitCsv(text.startsWith(BOM) ? text.slice(1) : text); // tira o BOM que o Excel coloca no UTF-8
  const errors: CsvError[] = [];
  if (!records.length) return { rows: [], errors: [{ line: 1, message: "Arquivo vazio." }] };

  const header = records[0].fields.map((h) => h.trim());
  const full = header.join(",") === RADAR_HEADER_FULL.join(",");
  if (!full && header.join(",") !== RADAR_HEADER.join(",")) {
    const sep = header.length === 1 && header[0].includes(";") ? " O arquivo parece usar ponto e vírgula; o separador é a vírgula." : "";
    return { rows: [], errors: [{ line: 1, message: `Cabeçalho diferente do esperado. Use exatamente: ${RADAR_HEADER.join(",")} (e, se tiver, ,${RADAR_HEADER_EXTRA.join(",")} no fim).${sep}` }] };
  }
  const cols: readonly string[] = full ? RADAR_HEADER_FULL : RADAR_HEADER;

  const todayIso = isoDate(today);
  const rows: RadarRow[] = [];
  const seen = new Map<string, number>();

  for (const { fields, line } of records.slice(1)) {
    if (fields.length !== cols.length) {
      errors.push({ line, message: `Esperava ${cols.length} colunas e veio ${fields.length}. Nome com vírgula precisa ir entre aspas.` });
      continue;
    }
    const v = Object.fromEntries(cols.map((h, i) => [h, fields[i].trim()])) as Record<(typeof RADAR_HEADER_FULL)[number], string>;
    const problems: string[] = [];

    const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v.data);
    const validDate = d && (() => {
      const dt = new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]));
      return dt.getFullYear() === Number(d[1]) && dt.getMonth() === Number(d[2]) - 1 && dt.getDate() === Number(d[3]);
    })();
    if (!v.data) problems.push("data vazia");
    else if (!validDate) problems.push(`data "${v.data}" inválida (use AAAA-MM-DD)`);
    else if (v.data > todayIso) problems.push(`data ${v.data} está no futuro`);

    if (!v.oferta) problems.push("oferta vazia");
    else if (v.oferta.length > 200) problems.push("oferta com mais de 200 caracteres");
    if (!v.anunciante) problems.push("anunciante vazio");
    else if (v.anunciante.length > 200) problems.push("anunciante com mais de 200 caracteres");
    if (!v.page_id) problems.push("page_id vazio");
    else if (!/^\d{1,30}$/.test(v.page_id)) problems.push(`page_id "${v.page_id}" deve ter só dígitos`);

    const int = (name: keyof typeof v, required: boolean): number | null => {
      const s = v[name];
      if (!s) { if (required) problems.push(`${name} vazio`); return null; }
      if (!INT.test(s)) { problems.push(`${name} "${s}" deve ser um número inteiro, 0 ou maior`); return null; }
      return Number(s);
    };
    const anuncios = int("anuncios_ativos", true);
    const familias = int("familias_vivas", false);
    const variantes = int("variantes_14d", false);
    const idade = int("idade_dias", false);

    let preco: number | null = null;
    if (v.preco) {
      if (DECIMAL.test(v.preco)) preco = Number(v.preco);
      else problems.push(v.preco.includes(",") ? `preco "${v.preco}" usa vírgula; use ponto (ex.: 14.90)` : `preco "${v.preco}" inválido`);
    }

    if (!v.link_ad_library) problems.push("link_ad_library vazio");
    else if (!v.link_ad_library.startsWith(AD_LIBRARY_PREFIX)) problems.push("link_ad_library precisa ser da Biblioteca de Anúncios (https://www.facebook.com/ads/library/...)");

    // Opcionais: o link de um anúncio (da Biblioteca) e o site de destino dele
    const linkAnuncio = v.link_anuncio || null;
    if (linkAnuncio && (!linkAnuncio.startsWith(AD_LIBRARY_PREFIX) || linkAnuncio.length > 500)) problems.push("link_anuncio precisa ser da Biblioteca de Anúncios (https://www.facebook.com/ads/library/...)");
    const destino = v.url_destino || null;
    if (destino && (!/^https?:\/\/\S+$/.test(destino) || destino.length > 500)) problems.push(`url_destino "${destino.slice(0, 60)}" precisa ser um endereço começando com https://`);

    if (problems.length) {
      errors.push({ line, message: problems.join("; ") });
      continue;
    }
    const key = `${v.data}|${offerKey(v.page_id, v.oferta)}`;
    if (seen.has(key)) {
      errors.push({ line, message: `repete a oferta "${v.oferta}" (page_id ${v.page_id}) na mesma data da linha ${seen.get(key)}` });
      continue;
    }
    seen.set(key, line);
    rows.push({
      data: v.data, oferta: v.oferta, anunciante: v.anunciante, page_id: v.page_id, nicho: v.nicho,
      anuncios_ativos: anuncios!, familias_vivas: familias, variantes_14d: variantes, idade_dias: idade, preco,
      link_ad_library: v.link_ad_library,
      ...(full ? { link_anuncio: linkAnuncio, url_destino: destino } : {}),
    });
  }
  return { rows, errors };
}

/** O mesmo cálculo da view radar_offers (usado no modo demonstração). */
export function computeRadarOffers(snapshots: RadarSnapshot[]): RadarOffer[] {
  if (!snapshots.length) return [];
  const dates = [...new Set(snapshots.map((s) => s.data))].sort();
  const last = dates[dates.length - 1];
  const prevRun = dates.length > 1 ? dates[dates.length - 2] : null;
  const byKey = new Map<string, RadarSnapshot[]>();
  for (const s of snapshots) byKey.set(s.offer_key, [...(byKey.get(s.offer_key) ?? []), s]);
  return [...byKey.values()].map((list) => {
    const sorted = [...list].sort((a, b) => (a.data < b.data ? 1 : -1));
    const cur = sorted[0];
    const prev = sorted[1] ?? null;
    const variacao = prev ? cur.anuncios_ativos - prev.anuncios_ativos : null;
    return {
      offer_key: cur.offer_key, oferta: cur.oferta, anunciante: cur.anunciante, page_id: cur.page_id, nicho: cur.nicho,
      link_ad_library: cur.link_ad_library, ultima_data: cur.data, anuncios_ativos: cur.anuncios_ativos,
      familias_vivas: cur.familias_vivas, variantes_14d: cur.variantes_14d, idade_dias: cur.idade_dias, preco: cur.preco,
      anterior_data: prev?.data ?? null, anterior_ativos: prev?.anuncios_ativos ?? null, variacao,
      variacao_pct: prev && prev.anuncios_ativos > 0 ? Math.round((1000 * (variacao ?? 0)) / prev.anuncios_ativos) / 10 : null,
      primeira_data: sorted[sorted.length - 1].data,
      nova: sorted[sorted.length - 1].data === last && prevRun !== null,
      sumiu: cur.data < last,
      link_anuncio: sorted.find((x) => x.link_anuncio)?.link_anuncio ?? null,
      url_destino: sorted.find((x) => x.url_destino)?.url_destino ?? null,
    };
  });
}

export type RadarMetric = "anuncios_ativos" | "familias_vivas" | "variantes_14d";

export const METRIC_LABEL: Record<RadarMetric, string> = {
  anuncios_ativos: "Anúncios ativos",
  familias_vivas: "Famílias vivas",
  variantes_14d: "Variantes (14 dias)",
};

export interface RadarSeries {
  dates: string[];
  lines: { key: string; oferta: string; anunciante: string; points: (number | null)[] }[];
}

/** Séries do gráfico: eixo X = datas da mineração no período, uma linha por oferta. */
export function radarSeries(snapshots: RadarSnapshot[], metric: RadarMetric, keys: string[], from?: string): RadarSeries {
  const inRange = snapshots.filter((s) => !from || s.data >= from);
  const dates = [...new Set(inRange.map((s) => s.data))].sort();
  const lines = keys.map((key) => {
    const own = inRange.filter((s) => s.offer_key === key);
    const ref = own[own.length - 1] ?? snapshots.find((s) => s.offer_key === key);
    const byDate = new Map(own.map((s) => [s.data, s[metric]]));
    return { key, oferta: ref?.oferta ?? key, anunciante: ref?.anunciante ?? "", points: dates.map((d) => byDate.get(d) ?? null) };
  });
  return { dates, lines };
}

/** Variação no período: primeira e última leitura de cada oferta a partir de `from`. */
export function periodChange(snapshots: RadarSnapshot[], from?: string) {
  const out = new Map<string, { first: number; last: number; delta: number; pct: number | null }>();
  const sorted = snapshots.filter((s) => !from || s.data >= from).sort((a, b) => (a.data < b.data ? -1 : 1));
  for (const s of sorted) {
    const cur = out.get(s.offer_key);
    const first = cur ? cur.first : s.anuncios_ativos;
    const delta = s.anuncios_ativos - first;
    out.set(s.offer_key, { first, last: s.anuncios_ativos, delta, pct: first > 0 ? Math.round((1000 * delta) / first) / 10 : null });
  }
  return out;
}

/** Cards do topo: maior alta, quantas entraram e quantas caíram mais de 50% desde a mineração anterior. */
export function radarSummary(offers: RadarOffer[]) {
  const active = offers.filter((o) => !o.sumiu);
  const top = [...active].filter((o) => (o.variacao ?? 0) > 0).sort((a, b) => (b.variacao ?? 0) - (a.variacao ?? 0))[0] ?? null;
  return {
    top,
    entered: active.filter((o) => o.nova).length,
    fell: active.filter((o) => (o.variacao_pct ?? 0) <= -50).length,
    gone: offers.filter((o) => o.sumiu).length,
  };
}

// ---- Painel de sinal (radar como instrumento) ----

export type SignalKind = "subindo" | "caindo" | "estavel" | "nova" | "sumiu" | "em_teste" | "primeira";

export interface Signal {
  kind: SignalKind;
  label: string;
  hint: string;
  hot: boolean; // pinta com a cor de destaque (ela só aparece quando significa algo)
}

/** Limite de variação, em %, para chamar de subindo ou caindo desde a mineração anterior. */
export const SIGNAL_STEP_PCT = 20;
/** Fração de anúncios com menos de 14 dias a partir da qual a página parece estar testando criativos. */
export const TESTING_SHARE = 0.5;

/** Leitura de uma oferta do radar em uma palavra. Só usa o que foi medido; "em teste" é hipótese e diz isso. */
export function radarSignal(o: RadarOffer): Signal {
  if (o.sumiu) return { kind: "sumiu", label: "sumiu", hint: "Não apareceu na última mineração.", hot: false };
  if (o.nova) return { kind: "nova", label: "nova", hint: "Entrou no radar na última mineração.", hot: true };
  if (o.variacao != null) {
    const pct = o.variacao_pct ?? (o.variacao > 0 ? Infinity : o.variacao < 0 ? -Infinity : 0);
    if (pct >= SIGNAL_STEP_PCT) return { kind: "subindo", label: "subindo", hint: `Subiu ${SIGNAL_STEP_PCT}% ou mais desde a mineração anterior.`, hot: true };
    if (pct <= -SIGNAL_STEP_PCT) return { kind: "caindo", label: "caindo", hint: `Caiu ${SIGNAL_STEP_PCT}% ou mais desde a mineração anterior.`, hot: false };
    return { kind: "estavel", label: "estável", hint: `Variou menos de ${SIGNAL_STEP_PCT}% desde a mineração anterior.`, hot: false };
  }
  if (o.variantes_14d != null && o.anuncios_ativos > 0 && o.variantes_14d / o.anuncios_ativos >= TESTING_SHARE) {
    return { kind: "em_teste", label: "em teste", hint: "Hipótese: metade ou mais dos anúncios tem menos de 14 dias, sinal de teste de criativos.", hot: false };
  }
  return { kind: "primeira", label: "1ª leitura", hint: "Só uma mineração até agora; a variação aparece na próxima.", hot: false };
}

/**
 * Quantas marcas do medidor acendem. Escala por raiz quadrada, para uma oferta pequena não sumir ao lado de
 * uma grande; qualquer valor acima de zero acende ao menos uma marca.
 */
export function meterFill(value: number, max: number, ticks: number): number {
  if (value <= 0 || max <= 0 || ticks <= 0) return 0;
  return Math.min(ticks, Math.max(1, Math.round(ticks * Math.sqrt(Math.min(value, max) / max))));
}

/** Próxima mineração prevista: a segunda ou quinta-feira seguinte à última leitura (AAAA-MM-DD). */
export function nextMiningDate(last: string, days: number[] = [1, 4]): string {
  const d = new Date(`${last}T12:00:00`);
  for (let i = 1; i <= 7; i++) {
    d.setDate(d.getDate() + 1);
    if (days.includes(d.getDay())) return isoDate(d);
  }
  return isoDate(d);
}

// ---------- Por que esta oferta (estudo de caso de 11/11/2026) ----------
// O motivo nº 1 de compra é escolher a oferta certa e entender por quê. A leitura usa só o que foi medido na
// mineração; cada motivo leva a etiqueta de evidência: fato (medido), hipótese (interpretação) ou alerta.

export type ReasonKind = "fato" | "hipotese" | "alerta";
export interface RadarReason { kind: ReasonKind; text: string }
export interface RadarWhy {
  /** Leitura em poucas palavras: "Vale olhar agora", "Acompanhar", "Esfriando", "Fora do ar" */
  verdict: string;
  /** Liga a cor de destaque (só quando a leitura é forte) */
  strong: boolean;
  reasons: RadarReason[];
}

/** Quantas leituras seguidas, contando da última, a oferta subiu em anúncios ativos. */
export function risingStreak(points: (number | null)[]): number {
  let n = 0;
  for (let i = points.length - 1; i > 0; i--) {
    const a = points[i - 1];
    const b = points[i];
    if (a == null || b == null || b <= a) break;
    n++;
  }
  return n;
}

const nf = (n: number) => n.toLocaleString("pt-BR");

export function radarWhy(o: RadarOffer, points: (number | null)[] = []): RadarWhy {
  const reasons: RadarReason[] = [];
  if (o.sumiu) {
    reasons.push({ kind: "alerta", text: "Não apareceu na última mineração" });
    return { verdict: "Fora do ar", strong: false, reasons };
  }
  const streak = risingStreak(points);
  const pct = o.variacao_pct;
  if (streak >= 2) reasons.push({ kind: "fato", text: `Subiu em ${streak} leituras seguidas` });
  if (o.variacao != null && o.variacao > 0) reasons.push({ kind: "fato", text: `+${nf(o.variacao)} anúncios desde a leitura anterior${pct != null ? ` (+${nf(Math.round(pct))}%)` : ""}` });
  if (o.variacao != null && o.variacao < 0) reasons.push({ kind: "alerta", text: `${nf(Math.abs(o.variacao))} anúncios a menos desde a leitura anterior${pct != null ? ` (−${nf(Math.abs(Math.round(pct)))}%)` : ""}` });
  if (o.nova) reasons.push({ kind: "fato", text: "Entrou no radar na última mineração" });
  if (o.anuncios_ativos >= 30) reasons.push({ kind: "fato", text: `${nf(o.anuncios_ativos)} anúncios ativos ao mesmo tempo` });
  if (o.familias_vivas != null && o.familias_vivas >= 3) reasons.push({ kind: "fato", text: `${nf(o.familias_vivas)} famílias de criativo vivas` });
  if (o.variantes_14d != null && o.variantes_14d > 0 && o.anuncios_ativos > 0 && o.variantes_14d / o.anuncios_ativos >= TESTING_SHARE) {
    reasons.push({ kind: "hipotese", text: `${nf(o.variantes_14d)} criativos novos em 14 dias: o anunciante parece estar testando e investindo` });
  }
  if (o.idade_dias != null && o.idade_dias >= 30) reasons.push({ kind: "fato", text: `No ar há ${nf(o.idade_dias)} dias` });
  if (o.idade_dias != null && o.idade_dias < 7) reasons.push({ kind: "alerta", text: "Menos de uma semana no ar: cedo para concluir" });

  const rising = streak >= 2 || (pct != null && pct >= SIGNAL_STEP_PCT) || (o.nova && o.anuncios_ativos >= 20);
  const falling = pct != null && pct <= -SIGNAL_STEP_PCT;
  const verdict = rising ? "Vale olhar agora" : falling ? "Esfriando" : "Acompanhar";
  if (reasons.length === 0) reasons.push({ kind: "fato", text: "Só uma leitura até agora; a variação aparece na próxima mineração" });
  return { verdict, strong: rising, reasons };
}
