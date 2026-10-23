// Textos e regras das ofertas (cadeado, loja em Plano e créditos, início)
import type { Plan, Tool, ToolId } from "./types";
import { formatMoney } from "./utils";

// "R$ 27/mês" ou "R$ 27 (pagamento único)"
export function toolPrice(t: Tool) {
  return `${formatMoney(t.price_cents)}${t.recurring ? "/mês" : " (pagamento único)"}`;
}

// "100 créditos por mês (≈ 20 gerações)"
export function toolCreditsLine(t: Tool) {
  if (!t.included_credits) return null;
  const gens = t.credit_cost > 0 ? Math.floor(t.included_credits / t.credit_cost) : 0;
  return `${t.included_credits.toLocaleString("pt-BR")} créditos${t.recurring ? " por mês" : ""}${gens ? ` (≈ ${gens} ${gens === 1 ? "geração" : "gerações"})` : ""}`;
}

// Próximo degrau da escada: o plano pago mais barato que inclui a ferramenta
export function cheapestPlanWith(plans: Plan[], id: ToolId, currentPlan: Plan | null) {
  return plans
    .filter((p) => p.active && p.price_cents > 0 && p.id !== currentPlan?.id && p.tools.includes(id))
    .sort((a, b) => a.price_cents - b.price_cents)[0];
}

// Próximo degrau para quem já está num plano: o plano pago mais barato acima do atual
export function nextPlan(plans: Plan[], current: Plan | null) {
  return plans
    .filter((p) => p.active && p.price_cents > (current?.price_cents ?? 0))
    .sort((a, b) => a.price_cents - b.price_cents)[0];
}
