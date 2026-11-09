// Conteúdo da landing page de vendas (/oferta). O admin edita em Administração > Landing page;
// campo vazio usa o texto padrão abaixo. {app} vira o nome da plataforma e {mecanismo} o nome do mecanismo.

export interface LandingStep {
  title: string;
  text: string;
}

export interface LandingContent {
  vsl: string;               // link (YouTube, Vimeo, Panda...) ou código de incorporação (VTurb)
  vsl_vertical: boolean;     // VSL em pé (9:16)
  cta_delay_seconds: number; // botão abaixo da VSL só aparece depois de X segundos (0 = sempre)
  eyebrow: string;
  headline: string;
  subheadline: string;
  cta_label: string;
  cta_url: string;
  pain_title: string;
  pains: string[];
  mechanism_name: string;
  mechanism_title: string;
  mechanism_text: string;
  steps: LandingStep[];
  show_tools: boolean;
  plan_ids: string[];                  // planos mostrados na landing, nesta ordem (vazio = padrão)
  plan_labels: Record<string, string>; // nome do plano só na landing (vazio = nome do plano)
  final_title: string;
  guarantee: string;
}

// Textos padrão (plano "Lança + Low Ticket OS", seções 1 e 12.2): concretos, sem promessa de faturamento
// (risco de reprovação na Meta e contra a regra do OS). O admin troca em Administração > Landing page.
export const LANDING_DEFAULTS: LandingContent = {
  vsl: "",
  vsl_vertical: false,
  cta_delay_seconds: 0,
  eyebrow: "Para quem vende low ticket no Meta Ads",
  headline: "Saiba se a oferta paga a conta antes de queimar o próximo real",
  subheadline: "O {app} mostra o que está escalando na Biblioteca de Anúncios, ajuda a modelar a sua oferta, cria o material com o DNA dela e diz, com os seus números, se é hora de continuar, matar ou escalar.",
  cta_label: "Começar agora",
  cta_url: "",
  pain_title: "Onde o low ticket costuma dar errado",
  pains: [
    "Escolher a oferta pelo achismo, sem saber o que está escalando de verdade",
    "Copiar o anúncio do concorrente em vez de entender o mecanismo que faz ele vender",
    "Gerar criativo atrás de criativo sem uma hipótese para testar",
    "Ver ROAS positivo no Gerenciador e o caixa não subir, porque o CPA não paga a conta depois das taxas",
    "Escalar no impulso, ou matar cedo demais, sem um critério escrito",
  ],
  mechanism_name: "Método dos Portões",
  mechanism_title: "Uma oferta, sete fases e cinco portões",
  mechanism_text: "O problema raramente é o criativo: é passar de fase sem prova. Cada oferta no {app} atravessa cinco portões com checklist: evidência (G1), Offer Gate (G2), pronto para o ar (G3), decisão com dados (G4) e pós-mortem (G5). Nenhum real vai para o anúncio antes de a conta fechar no papel, e nenhuma escala acontece sem os seus números dizerem sim. O app recomenda; quem decide é você.",
  steps: [
    { title: "Radar", text: "As ofertas que estão subindo, atualizadas duas vezes por semana, com o link da Biblioteca." },
    { title: "Oferta", text: "Análise da referência, modelagem da sua oferta e o DNA dela em todas as ferramentas." },
    { title: "Decisão", text: "Suba os relatórios: CPA, ROAS e lucro calculados em código, e o consultor diz o que fazer." },
  ],
  show_tools: true,
  // Estudo de caso de 09/11/2026: a landing mostra só dois planos, para não pôr preços vizinhos lado a lado.
  plan_ids: ["basico", "pro"],
  plan_labels: { basico: "Essencial" },
  final_title: "Sua próxima oferta começa pelo radar",
  guarantee: "Garantia incondicional de 7 dias: se não gostar, devolvemos 100% do valor.",
};

// Junta o que o admin salvou com o padrão (campo vazio = padrão)
export function withDefaults(saved: Partial<LandingContent> | null | undefined): LandingContent {
  const s = saved ?? {};
  const pick = <K extends keyof LandingContent>(k: K): LandingContent[K] => {
    const v = s[k];
    if (v === undefined || v === null) return LANDING_DEFAULTS[k];
    if (typeof v === "string" && !v.trim() && k !== "vsl" && k !== "cta_url") return LANDING_DEFAULTS[k];
    if (Array.isArray(v) && v.length === 0) return LANDING_DEFAULTS[k];
    return v as LandingContent[K];
  };
  return Object.fromEntries((Object.keys(LANDING_DEFAULTS) as (keyof LandingContent)[]).map((k) => [k, pick(k)])) as unknown as LandingContent;
}

export function fillVars(text: string, vars: { app: string; mecanismo: string }) {
  return text.split("{app}").join(vars.app).split("{mecanismo}").join(vars.mecanismo);
}

export interface LandingPlan { id: string; price_cents: number; active: boolean; name: string }

/** Planos que a landing mostra: os escolhidos, na ordem escolhida, com o nome da landing. Nenhum escolhido existe = todos os pagos. */
export function landingPlans<P extends LandingPlan>(plans: P[], c: Pick<LandingContent, "plan_ids" | "plan_labels">): P[] {
  const sellable = plans.filter((p) => p.active && p.id !== "free" && p.price_cents > 0);
  const picked = c.plan_ids.map((id) => sellable.find((p) => p.id === id)).filter((p): p is P => !!p);
  const list = picked.length ? picked : [...sellable].sort((a, b) => a.price_cents - b.price_cents);
  return list.map((p) => ({ ...p, name: c.plan_labels[p.id]?.trim() || p.name }));
}
