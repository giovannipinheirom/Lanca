// Dados de exemplo da landing (briefing de 12/11/2026): ofertas reais da mineração de 08/11/2026 e um exemplo de
// vendas (avisado como exemplo). Ficam fora do ProductFilm para a landing usar sem carregar o vídeo inteiro.
import type { MetricRow } from "../../lib/economics";
import type { RadarOffer, RadarSeries } from "../../lib/radar";

export const MINED = "2026-11-08";
const LIB = "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&search_type=page&media_type=all&view_all_page_id=";
const RAW: [string, string, string, string, number, number, number | null, number][] = [
  ["Kit 50 calendários 2027 para professora", "Atividades infantil", "265589206630616", "Educação infantil", 100, 13, 7.9, 36],
  ["Torta gelada sem forno", "Patricia Lima", "707762255758440", "Receitas", 59, 11, null, 33],
  ["Kit lembrancinhas de Natal", "Alice Silva", "721294894397121", "Artesanato", 34, 22, 10, 27],
  ["Bíblia prática (estudo)", "Wade Corbin", "1247018405169693", "Cristão", 32, 19, null, 6],
  ["Receitas Saudáveis 2026 (glicose)", "Receitas Saudáveis 2026", "1102437612961321", "Receitas / saúde", 27, 15, 10, 59],
  ["História / romance (não identificado)", "Morgan Erickson", "1272205325986701", "Não identificado", 23, 14, null, 8],
];
export const OFFERS: RadarOffer[] = RAW.map(([oferta, anunciante, page_id, nicho, ativos, novos, preco, idade]) => ({
  offer_key: `${page_id}:${oferta.toLowerCase()}`, oferta, anunciante, page_id, nicho, link_ad_library: LIB + page_id,
  ultima_data: MINED, anuncios_ativos: ativos, familias_vivas: null, variantes_14d: novos, idade_dias: idade, preco,
  anterior_data: null, anterior_ativos: null, variacao: null, variacao_pct: null, primeira_data: MINED, nova: false, sumiu: false,
}));
export const SERIES: RadarSeries = { dates: [MINED], lines: OFFERS.map((o) => ({ key: o.offer_key, oferta: o.oferta, anunciante: o.anunciante, points: [o.anuncios_ativos] })) };

// Exemplo (não é venda real): 31 vendas, R$ 601,40 de gasto, bump de R$ 17 aceito por parte dos compradores
export const EXAMPLE_ROWS: MetricRow[] = [
  { fonte: "gerenciador", data: "2026-11-12", anuncio: "H1 · sem tempo", gasto: 361.4, impressoes: 41200, cliques: 980, checkouts: 52, vendas: 19, receita: 577.6 },
  { fonte: "gerenciador", data: "2026-11-12", anuncio: "H2 · tema do mês", gasto: 240, impressoes: 30100, cliques: 610, checkouts: 29, vendas: 12, receita: 364.8 },
];
export const PARAMS = { preco: 27, bump: 17, taxa_pct: 0.099, taxa_fixa: 2.49 };
