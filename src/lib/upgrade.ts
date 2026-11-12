// Caminho do upgrade para o Pro e do downsell de créditos, usado pelo cadeado e pela página /obrigado.
// Lógica pura: escolhe o link de compra a partir dos planos e pacotes do banco.
import { PLAN_PRO, PRICING } from "./pricing";
import type { CreditPack, Plan } from "./types";

export function proPlan(plans: Plan[]): Plan | undefined {
  return plans.find((p) => p.id === PLAN_PRO && p.active);
}

/** O pacote do downsell: 20 créditos por R$ 27 (ou o de 20 créditos mais barato que tiver link). */
export function downsellPack(packs: CreditPack[]): CreditPack | undefined {
  const ok = packs.filter((c) => c.active && c.checkout_url && c.credits === PRICING.credits_20.credits);
  return ok.find((c) => c.price_cents === PRICING.credits_20.price_cents) ?? ok.sort((a, b) => a.price_cents - b.price_cents)[0];
}

/** Rótulo do botão de upgrade: o 1º mês promocional só vale no upsell (quem tem o Radar). */
export function upgradeLabel(onRadar: boolean) {
  // Valor redondo, como no briefing ("R$ 97"), com espaço comum
  const brl = (c: number) => `R$ ${(c / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;
  return onRadar ? `Liberar no Pro — 1º mês ${brl(PRICING.pro.first_month_cents)}` : `Assinar o Pro — ${brl(PRICING.pro.monthly_cents)}/mês`;
}
