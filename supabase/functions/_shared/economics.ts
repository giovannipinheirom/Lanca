// Economia da oferta e métricas do teste (plano, seção 14.8). Funções puras, sem dependência de Deno nem do
// navegador: o MESMO arquivo é usado pelo app (src/lib/economics.ts reexporta) e pela Edge Function advise, para o
// consultor nunca receber número diferente do que o cliente vê. Testes em src/lib/economics.test.ts.
// A IA nunca calcula nada disto; ela só escreve em cima destes números.

export interface EconomicsParams {
  preco?: number | null; // preço do produto principal (usado antes de existir venda)
  bump?: number | null;
  upsell?: number | null;
  cpa_maximo?: number | null;
  orcamento_teste?: number | null;
  taxa_pct?: number | null; // taxa da plataforma de pagamento, em fração (0.099 = 9,9%)
  taxa_fixa?: number | null; // R$ por venda
  imposto_pct?: number | null; // fração do ticket
  margem_desejada?: number | null; // fração (0.3 = 30%)
  min_vendas?: number | null; // mínimo de vendas para decidir
  min_gasto?: number | null; // mínimo de gasto (R$) para decidir; vazio = 2 × CPA de equilíbrio
}

/** Padrões usados quando a oferta não define o parâmetro (Hotmart: 9,9% + R$ 1,00). */
export const ECON_DEFAULTS = {
  taxa_pct: 0.099,
  taxa_fixa: 1,
  imposto_pct: 0,
  margem_desejada: 0.3,
  min_vendas: 5,
} as const;

export interface MetricRow {
  fonte: "gerenciador" | "utmify";
  data: string;
  anuncio: string;
  gasto: number;
  impressoes: number;
  cliques: number;
  checkouts: number;
  vendas: number;
  receita: number;
}

export interface Totals {
  gasto: number;
  impressoes: number;
  cliques: number;
  checkouts: number;
  vendas: number;
  receita: number;
}

export interface Metrics extends Totals {
  cpc: number | null;
  ctr: number | null; // fração
  conv_checkout: number | null; // fração
  cpa: number | null;
  roas: number | null;
  aov: number | null; // ticket médio (inclui bump e upsell)
  receita_liquida_venda: number | null;
  cpa_equilibrio: number | null;
  cpa_alvo: number | null;
  roas_equilibrio: number | null;
  lucro: number | null; // vendas × receita líquida por venda − gasto
  min_gasto: number | null;
  min_vendas: number;
  dados_suficientes: boolean;
  /** De onde vieram vendas e receita: a Utmify vale mais que o pixel quando existe. */
  fonte_vendas: "utmify" | "gerenciador" | "nenhuma";
}

const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const div = (a: number, b: number) => (b > 0 ? a / b : null);
const round = (v: number | null, places = 2) => (v == null ? null : Math.round(v * 10 ** places) / 10 ** places);

/**
 * Soma as linhas do teste. Gasto, impressões e cliques vêm do Gerenciador; vendas, receita e checkouts vêm da
 * Utmify quando ela foi enviada (o pixel subconta venda), senão do Gerenciador.
 */
export function totals(rows: MetricRow[]): { totals: Totals; fonte_vendas: Metrics["fonte_vendas"] } {
  const sum = (src: MetricRow[], k: keyof Totals) => src.reduce((s, r) => s + num(r[k]), 0);
  const ger = rows.filter((r) => r.fonte === "gerenciador");
  const utm = rows.filter((r) => r.fonte === "utmify");
  const salesSrc = utm.length ? utm : ger;
  // Sem Gerenciador, o gasto pode vir da própria Utmify
  const adSrc = ger.length ? ger : utm;
  return {
    totals: {
      gasto: round(sum(adSrc, "gasto"))!,
      impressoes: sum(adSrc, "impressoes"),
      cliques: sum(adSrc, "cliques"),
      checkouts: sum(salesSrc, "checkouts"),
      vendas: sum(salesSrc, "vendas"),
      receita: round(sum(salesSrc, "receita"))!,
    },
    fonte_vendas: utm.length ? "utmify" : ger.length ? "gerenciador" : "nenhuma",
  };
}

/** Receita líquida de uma venda: ticket − taxa % − taxa fixa − imposto. */
export function netPerSale(aov: number, p: EconomicsParams) {
  const taxaPct = p.taxa_pct ?? ECON_DEFAULTS.taxa_pct;
  const taxaFixa = p.taxa_fixa ?? ECON_DEFAULTS.taxa_fixa;
  const imposto = p.imposto_pct ?? ECON_DEFAULTS.imposto_pct;
  return aov - taxaPct * aov - taxaFixa - imposto * aov;
}

/** Ticket esperado antes de existir venda: o preço (bump e upsell não entram, porque não são certos). */
export const expectedAov = (p: EconomicsParams) => (p.preco && p.preco > 0 ? p.preco : null);

export function computeMetrics(rows: MetricRow[], p: EconomicsParams = {}): Metrics {
  const { totals: t, fonte_vendas } = totals(rows);
  const aov = div(t.receita, t.vendas) ?? expectedAov(p);
  const rl = aov == null ? null : netPerSale(aov, p);
  const cpaEq = rl != null && rl > 0 ? rl : null;
  const margem = p.margem_desejada ?? ECON_DEFAULTS.margem_desejada;
  const minVendas = p.min_vendas ?? ECON_DEFAULTS.min_vendas;
  const minGasto = p.min_gasto ?? (cpaEq != null ? 2 * cpaEq : null);
  // Dá para decidir quando já houve vendas suficientes OU gasto suficiente para uma conclusão (inclusive "não vende")
  const suficiente = t.vendas >= minVendas || (minGasto != null && t.gasto >= minGasto);
  return {
    ...t,
    cpc: round(div(t.gasto, t.cliques)),
    ctr: round(div(t.cliques, t.impressoes), 4),
    conv_checkout: round(div(t.vendas, t.checkouts), 4),
    cpa: round(div(t.gasto, t.vendas)),
    roas: round(div(t.receita, t.gasto)),
    aov: round(aov),
    receita_liquida_venda: round(rl),
    cpa_equilibrio: round(cpaEq),
    cpa_alvo: cpaEq == null ? null : round(cpaEq * (1 - margem)),
    roas_equilibrio: aov != null && cpaEq != null ? round(aov / cpaEq) : null,
    lucro: rl == null ? null : round(t.vendas * rl - t.gasto),
    min_gasto: round(minGasto),
    min_vendas: minVendas,
    dados_suficientes: suficiente,
    fonte_vendas,
  };
}

/** Métricas por anúncio (para a tabela de resultados). */
export function metricsByAd(rows: MetricRow[], p: EconomicsParams = {}) {
  const ads = [...new Set(rows.map((r) => r.anuncio || "(sem nome)"))];
  return ads
    .map((ad) => ({ anuncio: ad, ...computeMetrics(rows.filter((r) => (r.anuncio || "(sem nome)") === ad), p) }))
    .sort((a, b) => b.gasto - a.gasto);
}

/** Linhas FATOS prontas para o consultor e para a tela, sem opinião. */
export function factLines(m: Metrics): string[] {
  const brl = (v: number | null) => (v == null ? "—" : `R$ ${v.toFixed(2).replace(".", ",")}`);
  const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toFixed(2).replace(".", ",")}%`);
  return [
    `Gasto ${brl(m.gasto)} · ${m.impressoes} impressões · ${m.cliques} cliques (CTR ${pct(m.ctr)}, CPC ${brl(m.cpc)})`,
    `${m.checkouts} checkouts iniciados · ${m.vendas} vendas (conversão do checkout ${pct(m.conv_checkout)}) · vendas pela ${m.fonte_vendas}`,
    `Receita ${brl(m.receita)} · ticket médio ${brl(m.aov)} · CPA ${brl(m.cpa)} · ROAS ${m.roas ?? "—"}`,
    `CPA de equilíbrio ${brl(m.cpa_equilibrio)} · CPA alvo ${brl(m.cpa_alvo)} · ROAS de equilíbrio ${m.roas_equilibrio ?? "—"} · lucro ${brl(m.lucro)}`,
  ];
}
