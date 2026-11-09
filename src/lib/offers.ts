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

// ---------------------------------------------------------------------------
// Custo de API e margem (só para o admin enxergar a conta; não entra em nenhuma cobrança)
// ---------------------------------------------------------------------------

// Premissas editáveis em Administração > Ferramentas: dólar e taxa da plataforma de pagamento
// (Hotmart cobra 9,9% + R$ 1,00 por venda; Kiwify 8,99% + R$ 2,49)
export interface CostAssumptions {
  dollar: number;   // R$ por US$
  feePct: number;   // % da venda
  feeFixed: number; // R$ por venda
}
export const DEFAULT_ASSUMPTIONS: CostAssumptions = { dollar: 5.5, feePct: 9.9, feeFixed: 1 };

type Unit = [singular: string, plural: string];
// Custo por uso no modelo padrão de cada ferramenta, em dólar (preço oficial do Google):
// imagem Nano Banana 2 ≈ US$ 0,067; vídeo Omni Flash 720p ≈ US$ 0,10/s (clipe de 8 s);
// textos no Gemini Flash pelo tamanho típico de cada pedido (plano, seção 7)
export const API_COST_USD: Record<ToolId, { use: number; unit: Unit; extra?: number; extraUnit?: Unit; note?: string }> = {
  criativos: { use: 0.067, unit: ["imagem", "imagens"], note: "Nano Banana 2 (o Pro custa o dobro)" },
  thumbnails: { use: 0.067, unit: ["thumbnail", "thumbnails"], note: "Nano Banana 2 (o Pro custa o dobro)" },
  fotos: { use: 0.067, unit: ["foto", "fotos"], note: "Nano Banana 2; cada foto do ensaio é um uso" },
  influencer: { use: 0.067, unit: ["foto", "fotos"], note: "Nano Banana 2; criar o DNA é grátis" },
  copies: { use: 0.031, unit: ["copy", "copies"], note: "Gemini Flash (o Pro custa mais)" },
  paginas: { use: 0.091, unit: ["página", "páginas"], extra: 0.036, extraUnit: ["edição com IA", "edições com IA"], note: "Gemini Flash" },
  carrosseis: { use: 0.02, unit: ["roteiro", "roteiros"], extra: 0.067, extraUnit: ["imagem no slide", "imagens nos slides"], note: "roteiro no Gemini Flash; imagem no Nano Banana 2" },
  slides: { use: 0.045, unit: ["roteiro", "roteiros"], extra: 0.067, extraUnit: ["imagem no slide", "imagens nos slides"], note: "roteiro no Gemini Flash; imagem no Nano Banana 2" },
  videos: { use: 0.8, unit: ["vídeo de 8 s", "vídeos de 8 s"], note: "Omni Flash 720p (1080p custa mais)" },
  editor: { use: 0, unit: ["edição", "edições"], note: "roda no navegador, sem custo de API" },
};

export function apiCostBRL(id: ToolId, kind: "use" | "extra", a: CostAssumptions) {
  const c = API_COST_USD[id];
  return (kind === "use" ? c.use : c.extra ?? 0) * a.dollar;
}

// O que sobra da venda depois da taxa da plataforma de pagamento
export function netRevenueBRL(priceCents: number, a: CostAssumptions) {
  return Math.max(0, (priceCents / 100) * (1 - a.feePct / 100) - a.feeFixed);
}

export interface MarginRow {
  tool: Tool;
  kind: "use" | "extra";
  label: string;  // "imagens", "vídeos de 8 s"...
  uses: number | null; // null = ilimitado (custo 0 crédito)
  apiCost: number;     // R$ se o cliente gastar todos os créditos nisso
  profit: number;      // R$
  margin: number;      // fração do preço (0,62 = 62%)
}

// Quanto dá para gerar com X créditos em cada ferramenta e quanto sobra para nós, no pior caso
// (cliente gasta todos os créditos naquela ferramenta)
export function marginRows(credits: number, priceCents: number, tools: Tool[], a: CostAssumptions, only?: ToolId[]): MarginRow[] {
  const net = netRevenueBRL(priceCents, a);
  const price = priceCents / 100;
  const rows: MarginRow[] = [];
  for (const t of tools) {
    if (!t.enabled || t.coming_soon || (only && !only.includes(t.id))) continue;
    const c = API_COST_USD[t.id];
    const kinds: ("use" | "extra")[] = c.extra !== undefined ? ["use", "extra"] : ["use"];
    for (const kind of kinds) {
      const per = kind === "use" ? t.credit_cost : t.extra_credit_cost;
      const uses = per > 0 ? Math.floor(credits / per) : null;
      const apiCost = uses === null ? Infinity : uses * apiCostBRL(t.id, kind, a);
      const profit = net - apiCost;
      const unit = kind === "use" ? c.unit : c.extraUnit!;
      rows.push({ tool: t, kind, label: unit[1], uses, apiCost, profit, margin: price > 0 ? profit / price : 0 });
    }
  }
  return rows;
}

export const worstRow = (rows: MarginRow[]) => rows.reduce<MarginRow | null>((w, r) => (!w || r.profit < w.profit ? r : w), null);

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
export function lossRisk(t: Pick<Tool, "id" | "credit_cost" | "extra_credit_cost">, creditCents: number | null, a: CostAssumptions = DEFAULT_ASSUMPTIONS) {
  if (!creditCents) return null;
  const c = { use: apiCostBRL(t.id, "use", a), extra: API_COST_USD[t.id].extra !== undefined ? apiCostBRL(t.id, "extra", a) : undefined };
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
