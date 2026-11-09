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
  headline: "Veja o que está escalando, monte a sua oferta e decida com números",
  subheadline: "O {app} mostra as ofertas que estão subindo na Biblioteca de Anúncios, ajuda a modelar a sua, cria todo o material nas 9 ferramentas e diz, com os seus números, se é hora de continuar, matar ou escalar.",
  cta_label: "Começar agora",
  cta_url: "",
  pain_title: "Onde o low ticket costuma dar errado",
  pains: [
    "Escolher a oferta pelo achismo, sem saber o que está escalando de verdade",
    "Copiar o anúncio do concorrente em vez de entender o mecanismo que faz ele vender",
    "Gerar criativo atrás de criativo sem uma hipótese para testar",
    "Olhar o Gerenciador e não saber se o CPA paga a conta depois das taxas",
    "Escalar no impulso, ou matar cedo demais, sem um critério escrito",
  ],
  mechanism_name: "Método dos Portões",
  mechanism_title: "Uma oferta, sete fases e cinco portões",
  mechanism_text: "Cada oferta no {app} avança da análise à decisão. Para passar de fase, ela atravessa um portão com um checklist: evidência (G1), Offer Gate (G2), pronto para o ar (G3), decisão com dados (G4) e pós-mortem (G5). O app recomenda; quem decide é você. O que ganhou e o que perdeu vira padrão para a próxima oferta.",
  steps: [
    { title: "Radar", text: "As ofertas que estão subindo, atualizadas duas vezes por semana, com o link da Biblioteca." },
    { title: "Oferta", text: "Análise da referência, modelagem da sua oferta e o DNA dela em todas as ferramentas." },
    { title: "Decisão", text: "Suba os relatórios: CPA, ROAS e lucro calculados em código, e o consultor diz o que fazer." },
  ],
  show_tools: true,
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
