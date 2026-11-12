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
  // Estudo de caso de 11/11/2026: a compra vem de errar menos na escolha da oferta; a geração é consequência
  headline: "Escolha a oferta certa antes de gastar no Meta.",
  // Briefing de 12/11/2026 (§7): página de resposta direta com um preço só, o da Entrada
  subheadline: "O radar das ofertas low ticket que estão subindo, atualizado toda segunda e quinta, e o método para decidir o que matar e o que escalar.",
  cta_label: "Quero o {plano} — {preco}/mês",
  cta_url: "",
  pain_title: "Onde o low ticket costuma dar errado",
  pains: [
    "Escolher a oferta pelo achismo, sem saber o que está escalando de verdade",
    "Copiar o anúncio do concorrente em vez de entender o mecanismo que faz ele vender",
    "Gerar criativo atrás de criativo sem uma hipótese para testar",
    "Ferramentas espalhadas: ChatGPT, Canva, planilha e construtor de página, cada uma começando do zero",
    "Escalar no impulso, ou matar cedo demais, sem um critério escrito",
  ],
  mechanism_name: "Método dos Portões",
  mechanism_title: "Cada oferta anda por fases. Você sempre sabe o que falta.",
  mechanism_text: "Cada oferta no {app} anda por fases, da análise da referência à decisão, e atravessa cinco portões com checklist: evidência (G1), Offer Gate (G2), pronto para o ar (G3), decisão com dados (G4) e pós-mortem (G5). Você sempre sabe onde cada oferta está e o que falta. O que ganhou e o que perdeu vira padrão para a próxima.",
  steps: [
    { title: "Radar", text: "As ofertas que estão subindo, atualizadas duas vezes por semana, com o link da Biblioteca." },
    { title: "Oferta", text: "Análise da referência, modelagem da sua oferta e o DNA dela em todas as ferramentas." },
    { title: "Decisão", text: "Suba os relatórios: CPA, ROAS e lucro calculados em código, e o consultor diz o que fazer." },
  ],
  show_tools: true,
  // Estudo de caso de 09/11/2026: a landing mostra só dois planos, para não pôr preços vizinhos lado a lado.
  // 12/11/2026: um preço só na página, o do Lança Radar; o Pro aparece só no upsell
  plan_ids: ["radar"],
  plan_labels: { basico: "Essencial" },
  final_title: "Sua próxima oferta começa pelo radar.",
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

export function fillVars(text: string, vars: { app: string; mecanismo: string; plano?: string; preco?: string }) {
  return text.split("{app}").join(vars.app).split("{mecanismo}").join(vars.mecanismo)
    .split("{plano}").join(vars.plano ?? vars.app).split("{preco}").join(vars.preco ?? "");
}

export interface LandingPlan { id: string; price_cents: number; active: boolean; name: string }

/** Planos que a landing mostra: os escolhidos, na ordem escolhida, com o nome da landing. Nenhum escolhido existe = todos os pagos. */
export function landingPlans<P extends LandingPlan>(plans: P[], c: Pick<LandingContent, "plan_ids" | "plan_labels">): P[] {
  const sellable = plans.filter((p) => p.active && p.id !== "free" && p.price_cents > 0);
  const picked = c.plan_ids.map((id) => sellable.find((p) => p.id === id)).filter((p): p is P => !!p);
  const list = picked.length ? picked : [...sellable].sort((a, b) => a.price_cents - b.price_cents);
  return list.map((p) => ({ ...p, name: c.plan_labels[p.id]?.trim() || p.name }));
}

// Estudo de caso de 11/11/2026: "créditos" sem tradução gera desconfiança. Traduz o saldo do plano em entregas,
// com o custo real de cada ferramenta (nada de número inventado). Copy e página só entram na frase quando custam
// o mesmo que o criativo (o admin pode mudar o custo de cada uma).
export interface CreditCost { id: string; credit_cost: number; enabled?: boolean; coming_soon?: boolean }

function costOf(tools: CreditCost[], id: string) {
  const t = tools.find((x) => x.id === id && x.enabled !== false && !x.coming_soon);
  return t && t.credit_cost > 0 ? t.credit_cost : null;
}

export function creditUnits(tools: CreditCost[]): { image: number; plural: string; singular: string; video: number | null } | null {
  const image = costOf(tools, "criativos");
  if (!image) return null;
  const same = (["copies", "paginas"] as const).filter((id) => costOf(tools, id) === image);
  const names = { copies: ["copy", "copies"], paginas: ["página", "páginas"] } as const;
  const join = (words: string[]) => (words.length === 1 ? words[0] : `${words.slice(0, -1).join(", ")} ou ${words[words.length - 1]}`);
  return {
    image,
    singular: join(["criativo", ...same.map((id) => names[id][0])]),
    plural: join(["criativos", ...same.map((id) => names[id][1])]),
    video: costOf(tools, "videos"),
  };
}

export function creditExamples(credits: number, tools: CreditCost[]): { image: number; video: number | null } | null {
  const u = creditUnits(tools);
  if (!u || credits <= 0) return null;
  return { image: Math.floor(credits / u.image), video: u.video ? Math.floor(credits / u.video) : null };
}

// Como uma frase: "Até 30 criativos, copies ou páginas por mês, ou 3 vídeos"
export function creditExamplesText(credits: number, tools: CreditCost[]): string | null {
  const u = creditUnits(tools);
  const ex = creditExamples(credits, tools);
  if (!u || !ex) return null;
  const base = `Até ${ex.image} ${ex.image === 1 ? u.singular : u.plural} por mês`;
  return ex.video ? `${base}, ou ${ex.video} ${ex.video === 1 ? "vídeo" : "vídeos"}` : base;
}

// O que é crédito, numa frase: "Crédito é uso de IA: cada criativo, copy ou página gasta 1; cada vídeo, 8."
export function creditNote(tools: CreditCost[]): string | null {
  const u = creditUnits(tools);
  if (!u) return null;
  return `Crédito é uso de IA: cada ${u.singular} gasta ${u.image}${u.video ? `; cada vídeo, ${u.video}` : ""}.`;
}
