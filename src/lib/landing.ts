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

export const LANDING_DEFAULTS: LandingContent = {
  vsl: "",
  vsl_vertical: false,
  cta_delay_seconds: 0,
  eyebrow: "Para quem vende na internet e precisa de conteúdo novo todo dia",
  headline: "A IA que não começa do zero: ela parte do que já está vendendo",
  subheadline: "Criativos, vídeos, carrosséis, páginas e copies prontos em minutos, num lugar só. Sem designer, sem editor, sem aparecer e sem precisar entender de prompt.",
  cta_label: "Quero começar agora",
  cta_url: "",
  pain_title: "Se você vende online, provavelmente já passou por isso",
  pains: [
    "Passa horas no Canva e o criativo ainda sai com cara de amador",
    "Paga designer, editor e copywriter, e mesmo assim fica preso ao prazo deles",
    "Assina ChatGPT, gerador de imagem, editor de vídeo e mais um monte de ferramenta que não conversam entre si",
    "Escreve prompt atrás de prompt e a IA devolve algo genérico, que não vende",
    "Precisa postar e anunciar todo dia, mas não tem tempo e não quer aparecer",
  ],
  mechanism_name: "Motor de Padrões Validados",
  mechanism_title: "O problema não é você. É começar do zero.",
  mechanism_text: "A IA comum começa numa tela em branco e depende do seu prompt. O {mecanismo} faz o caminho contrário: cada ferramenta do {app} parte de um padrão que já funciona no mercado (modelos de anúncio que estão vendendo, thumbnails que viralizaram, estruturas dos grandes copywriters) e adapta para o seu produto. Você escolhe o padrão, a IA aplica.",
  steps: [
    { title: "Escolha o padrão", text: "Um modelo de anúncio validado, uma thumbnail de referência ou o estilo de um grande copywriter." },
    { title: "Diga o que você vende", text: "Produto, público e oferta, em poucas linhas. Sem prompt complicado." },
    { title: "Receba pronto para usar", text: "Criativos, vídeos, carrosséis, páginas e copies prontos para postar e anunciar." },
  ],
  show_tools: true,
  final_title: "Comece hoje e tenha conteúdo que vende ainda esta semana",
  guarantee: "Garantia incondicional de 7 dias: se não gostar, devolvemos 100% do seu dinheiro.",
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
