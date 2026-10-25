// Textos e regras das ofertas (cadeado, loja em Plano e créditos, início)
import type { Plan, Tool, ToolId } from "./types";
import { formatMoney } from "./utils";

// "1 crédito" / "3 créditos"
export const creditsLabel = (n: number) => `${n.toLocaleString("pt-BR")} ${n === 1 ? "crédito" : "créditos"}`;

// "R$ 29/mês" ou "R$ 29 (pagamento único)"
export function toolPrice(t: Tool) {
  return `${formatMoney(t.price_cents)}${t.recurring ? "/mês" : " (pagamento único)"}`;
}

// "20 créditos por mês (1 por uso de IA)" ou "100 créditos por mês (≈ 20 gerações)"
export function toolCreditsLine(t: Tool) {
  if (!t.included_credits) return null;
  const gens = t.credit_cost > 0 ? Math.floor(t.included_credits / t.credit_cost) : 0;
  const uses = t.credit_cost === 1 ? " (1 por uso de IA)" : gens ? ` (≈ ${gens} ${gens === 1 ? "geração" : "gerações"})` : "";
  return `${creditsLabel(t.included_credits)}${t.recurring ? " por mês" : ""}${uses}`;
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

// Custo real aproximado de API por uso, em reais (preço oficial do Google, dólar a R$ 5,50; plano, seção 7).
// Serve só para o admin enxergar a margem; não entra em nenhuma cobrança.
export const API_COST_BRL: Record<ToolId, { use: number; extra?: number }> = {
  criativos: { use: 0.39 },
  thumbnails: { use: 0.39 },
  fotos: { use: 0.39 },
  influencer: { use: 0.39 },
  copies: { use: 0.17 },
  paginas: { use: 0.5, extra: 0.2 },
  carrosseis: { use: 0.11, extra: 0.39 },
  slides: { use: 0.25, extra: 0.39 },
  videos: { use: 4.4 },
};

// O que é "ação extra com IA" em cada ferramenta (as outras não têm)
export const EXTRA_ACTION_LABEL: Partial<Record<ToolId, string>> = {
  paginas: "Edição ou nova seção com IA",
  carrosseis: "Imagem gerada no slide e Legenda IA",
  slides: "Imagem gerada no slide",
};

// Crédito mais barato que o cliente consegue comprar hoje (ferramenta avulsa, plano ou recarga)
export function cheapestCredit(tools: Tool[], plans: Plan[], packs: { name: string; credits: number; price_cents: number; active: boolean }[]) {
  const options = [
    ...tools.filter((t) => t.enabled && t.price_cents && t.included_credits > 0).map((t) => ({ name: `${t.name} avulsa`, value: t.price_cents! / t.included_credits })),
    ...plans.filter((p) => p.active && !p.byok && p.price_cents > 0 && p.monthly_credits > 0).map((p) => ({ name: `plano ${p.name}`, value: p.price_cents / p.monthly_credits })),
    ...packs.filter((c) => c.active && c.credits > 0 && c.price_cents > 0).map((c) => ({ name: c.name, value: c.price_cents / c.credits })),
  ];
  return options.sort((a, b) => a.value - b.value)[0] ?? null;
}

// Prejuízo provável: custo real de um uso maior que o que o cliente pagou pelos créditos dele
export function lossRisk(t: Pick<Tool, "id" | "credit_cost" | "extra_credit_cost">, creditCents: number | null) {
  if (!creditCents) return null;
  const c = API_COST_BRL[t.id];
  const paidUse = (t.credit_cost * creditCents) / 100;
  const paidExtra = (t.extra_credit_cost * creditCents) / 100;
  const useLoss = t.credit_cost > 0 ? c.use > paidUse : c.use > 0;
  const extraLoss = c.extra !== undefined && (t.extra_credit_cost > 0 ? c.extra > paidExtra : true);
  if (!useLoss && !extraLoss) return null;
  return {
    use: useLoss ? Math.ceil((c.use * 100) / creditCents) : null,
    extra: extraLoss && c.extra !== undefined ? Math.ceil((c.extra * 100) / creditCents) : null,
  };
}
