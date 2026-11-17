// Dados de exemplo da landing: ofertas reais do mega relatório de minerações de 16/11/2026 (anúncios ativos por
// leitura, contados na Biblioteca de Anúncios) e um exemplo de vendas (avisado como exemplo). Ficam fora do
// ProductFilm para a landing usar sem carregar o vídeo inteiro.
import type { MetricRow } from "../../lib/economics";
import type { RadarOffer, RadarSeries } from "../../lib/radar";

export const MINED = "2026-11-16";
const DATES = ["2026-10-28", "2026-11-08", "2026-11-16"];
const LIB = "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&search_type=page&media_type=all&view_all_page_id=";
// oferta, anunciante, page_id, nicho, ativos por leitura (null = não lida), novos em 14 dias, preço, idade em dias
const RAW: [string, string, string, string, (number | null)[], number | null, number | null, number | null][] = [
  ["Marcenaria +2.000 projetos", "Ricardo Artesanato", "913699531818972", "Ofícios", [190, 120, 230], null, 9.9, 85],
  ["2.600 receitas de crochê", "Crocheteca", "102604097817633", "Artesanato", [null, 32, 63], null, 13.9, 93],
  ["Música personalizada", "Imperial Melody", "1272331139288360", "Presente personalizado", [null, 43, 73], null, 9.9, null],
  ["Torta gelada sem forno", "Patricia Lima", "707762255758440", "Receitas", [null, 59, 72], 5, null, 41],
  ["Comandos elétricos", "Edgar Projetos", "888334494352521", "Ofícios", [25, 25, 38], 14, null, 49],
  ["Projetos de marcenaria", "Marceneiro Gabriel", "1175431365644306", "Ofícios", [15, 24, 34], 16, 9.9, 93],
];
export const OFFERS: RadarOffer[] = RAW.map(([oferta, anunciante, page_id, nicho, pts, novos, preco, idade]) => {
  const ativos = pts[pts.length - 1]!;
  const prev = pts[pts.length - 2] ?? null;
  const first = DATES[pts.findIndex((v) => v != null)];
  return {
    offer_key: `${page_id}:${oferta.toLowerCase()}`, oferta, anunciante, page_id, nicho, link_ad_library: LIB + page_id,
    ultima_data: MINED, anuncios_ativos: ativos, familias_vivas: null, variantes_14d: novos, idade_dias: idade, preco,
    anterior_data: prev == null ? null : DATES[DATES.length - 2], anterior_ativos: prev, variacao: prev == null ? null : ativos - prev,
    variacao_pct: prev ? Math.round((1000 * (ativos - prev)) / prev) / 10 : null, primeira_data: first, nova: false, sumiu: false,
  };
});
export const SERIES: RadarSeries = { dates: DATES, lines: RAW.map(([oferta, anunciante, page_id, , pts]) => ({ key: `${page_id}:${oferta.toLowerCase()}`, oferta, anunciante, points: pts })) };

// Exemplo (não é venda real): 31 vendas, R$ 601,40 de gasto, bump de R$ 17 aceito por parte dos compradores
export const EXAMPLE_ROWS: MetricRow[] = [
  { fonte: "gerenciador", data: "2026-11-12", anuncio: "H1 · sem tempo", gasto: 361.4, impressoes: 41200, cliques: 980, checkouts: 52, vendas: 19, receita: 577.6 },
  { fonte: "gerenciador", data: "2026-11-12", anuncio: "H2 · tema do mês", gasto: 240, impressoes: 30100, cliques: 610, checkouts: 29, vendas: 12, receita: 364.8 },
];
export const PARAMS = { preco: 27, bump: 17, taxa_pct: 0.099, taxa_fixa: 2.49 };
