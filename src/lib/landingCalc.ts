// Calculadora aberta da landing (estudo de caso de 09/11/2026, dor 1: "a conta não fecha e ele só descobre depois").
// Usa o mesmo netPerSale do app e do consultor: o número que o visitante vê é o mesmo que verá dentro do Lança.
import { netPerSale } from "./economics";

export interface Platform {
  id: string;
  name: string;
  pct: number; // fração (0.099 = 9,9%)
  fixa: number; // R$ por venda
}

/** Taxas publicadas por levantamentos de terceiros; mudam sem aviso, por isso a tela mostra a data e pede conferência. */
export const PLATFORMS: Platform[] = [
  { id: "hotmart", name: "Hotmart", pct: 0.099, fixa: 2.49 },
  { id: "kiwify", name: "Kiwify", pct: 0.0899, fixa: 2.49 },
];
export const PLATFORMS_AS_OF = "outubro de 2026";

export interface CalcInput {
  preco: number;
  bump: number; // preço do order bump (0 = sem bump)
  bumpTake: number; // fração dos compradores que leva o bump
  upsell: number; // preço do upsell (0 = sem upsell)
  upsellTake: number; // fração dos compradores que leva o upsell
  pct: number; // taxa da plataforma, fração
  fixa: number; // taxa fixa por transação, R$
  imposto: number; // fração do faturamento
}

export interface CalcResult {
  ticket: number; // faturamento médio por comprador (preço + bump e upsell esperados)
  cpaFrente: number | null; // CPA máximo só com o produto principal
  cpaMaximo: number | null; // CPA de empate com bump e upsell
  roasEmpate: number | null; // faturamento ÷ CPA máximo: abaixo disso, cada venda dá prejuízo
  custos: number; // taxas e imposto por comprador
}

const pos = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
const frac = (v: number) => Math.min(1, pos(v));

/**
 * Bump entra na mesma transação do produto (só a taxa percentual); upsell é outra transação (paga a taxa fixa de
 * novo), ponderado pela fração de quem compra.
 */
export function calcOffer(i: CalcInput): CalcResult {
  const p = { taxa_pct: pos(i.pct), taxa_fixa: pos(i.fixa), imposto_pct: pos(i.imposto) };
  const preco = pos(i.preco);
  const bump = pos(i.bump) * frac(i.bumpTake);
  const upsellPrice = pos(i.upsell);
  const upsellTake = frac(i.upsellTake);
  const ticket = preco + bump + upsellPrice * upsellTake;
  if (preco <= 0) return { ticket, cpaFrente: null, cpaMaximo: null, roasEmpate: null, custos: 0 };

  const frente = netPerSale(preco, p);
  const comBump = netPerSale(preco + bump, p);
  const upsellNet = upsellPrice > 0 ? upsellTake * netPerSale(upsellPrice, p) : 0;
  const cpaMaximo = comBump + upsellNet;
  const ok = (v: number) => (v > 0 ? Math.round(v * 100) / 100 : null);
  return {
    ticket: Math.round(ticket * 100) / 100,
    cpaFrente: ok(frente),
    cpaMaximo: ok(cpaMaximo),
    roasEmpate: cpaMaximo > 0 ? Math.round((ticket / cpaMaximo) * 100) / 100 : null,
    custos: Math.round((ticket - cpaMaximo) * 100) / 100,
  };
}

/** Lê número digitado em português ("27,90", "R$ 1.234,5", "20%"). */
export function parseBr(s: string): number {
  const clean = s.replace(/[^\d,.-]/g, "");
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}
