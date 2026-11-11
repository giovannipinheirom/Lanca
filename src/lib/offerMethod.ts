import type { EconomicsParams } from "./economics";

// O método do Low Ticket OS dentro do app (seção 4 do plano): fases da oferta, portões G1 a G5 e a ficha (DNA).
// O app recomenda; quem decide é o cliente. Tudo aqui são dados e funções puras (testadas em offerMethod.test.ts).

export type OfferPhase = "analise" | "modelagem" | "criacao" | "pre_lancamento" | "em_teste" | "decisao" | "encerrada";
export type GateId = "G1" | "G2" | "G3" | "G4" | "G5";

export interface PhaseInfo {
  id: OfferPhase;
  label: string;
  /** O que acontece nesta fase (texto curto da seção 4). */
  what: string;
}

export const PHASES: PhaseInfo[] = [
  { id: "analise", label: "Análise", what: "Desmontar a oferta de referência: mecanismo, avatar, dor, funil e preço." },
  { id: "modelagem", label: "Modelagem", what: "Montar a oferta própria: promessa, mecanismo, bônus, bump, upsell, preço e ângulos." },
  { id: "criacao", label: "Criação", what: "Gerar o material nas 9 ferramentas, já com o DNA da oferta; cada criativo declara a hipótese dele." },
  { id: "pre_lancamento", label: "Pré-lançamento", what: "Conferir checkout, rastreio, pixel, celular e termos antes de gastar." },
  { id: "em_teste", label: "Em teste", what: "Anúncios no ar. Subir os CSVs do Gerenciador e da Utmify; as métricas saem do código." },
  { id: "decisao", label: "Decisão", what: "Continuar, matar ou escalar, com motivo, ação, confiança e \"por que NÃO escalar?\"." },
  { id: "encerrada", label: "Encerrada", what: "Pós-mortem obrigatório: o que ganhou e o que perdeu vira padrão aprendido." },
];

export const phaseIndex = (p: OfferPhase) => PHASES.findIndex((x) => x.id === p);
export const phaseLabel = (p: OfferPhase | string | null) => PHASES.find((x) => x.id === p)?.label ?? "—";

export interface GateItem {
  id: string;
  label: string;
}

export interface Gate {
  id: GateId;
  name: string;
  /** Pergunta que o portão responde. */
  question: string;
  items: GateItem[];
}

// Portão que se atravessa ao SAIR de cada fase
export const GATE_ON_EXIT: Partial<Record<OfferPhase, Gate>> = {
  analise: {
    id: "G1",
    name: "G1 · Evidência",
    question: "Há evidência suficiente de que a oferta de referência vende?",
    items: [
      { id: "anuncios", label: "Tem anúncios ativos de forma contínua, não um pico isolado" },
      { id: "variantes", label: "O anunciante testa variações (famílias ou variantes novas nos últimos 14 dias)" },
      { id: "funil", label: "O funil foi aberto: página, checkout, preço, bump e upsell anotados" },
      { id: "mecanismo", label: "O mecanismo e o avatar estão identificados, com o trecho que mostra cada um" },
      { id: "fatos", label: "Fatos e hipóteses estão separados (nada de suposição tratada como fato)" },
    ],
  },
  modelagem: {
    id: "G2",
    name: "G2 · Offer Gate",
    question: "A oferta própria passa no Offer Gate?",
    items: [
      { id: "promessa", label: "A promessa é específica (resultado, prazo ou situação), não genérica" },
      { id: "mecanismo", label: "O mecanismo explica por que funciona e é diferente do de referência" },
      { id: "avatar", label: "O avatar está definido (quem é, onde está, o que já tentou)" },
      { id: "prova", label: "Nenhuma alegação sem prova: o que não temos fica como [INSERIR ...]" },
      { id: "compliance", label: "Sem risco de compliance (saúde, renda, antes/depois, promessa garantida)" },
    ],
  },
  pre_lancamento: {
    id: "G3",
    name: "G3 · Pronto para o ar",
    question: "Está tudo pronto para gastar com anúncio?",
    items: [
      { id: "checkout", label: "Checkout testado com uma compra real (com bump e upsell)" },
      { id: "rastreio", label: "Rastreio funcionando (UTMs chegando na Utmify)" },
      { id: "pixel", label: "Pixel e API de conversões disparando a compra" },
      { id: "celular", label: "Página e checkout conferidos no celular" },
      { id: "termos", label: "Termos, política de privacidade e contato na página" },
      { id: "inventado", label: "Nada inventado: sem depoimento, número de vendas ou urgência falsos" },
    ],
  },
  decisao: {
    id: "G4",
    name: "G4 · Decisão",
    question: "A decisão está apoiada em dados suficientes?",
    items: [
      { id: "dados", label: "O teste atingiu o mínimo de dados definido nos parâmetros da oferta" },
      { id: "motivo", label: "A decisão tem motivo e a próxima ação escritos" },
      { id: "porque_nao", label: "A pergunta \"por que NÃO escalar?\" foi respondida" },
      { id: "confianca", label: "A confiança está registrada (abaixo de 50%: coletar mais dados)" },
    ],
  },
  em_teste: undefined,
};

// G5 é o pós-mortem: fecha a oferta encerrada e vira padrão aprendido (F6). Não é pedido na troca de fase.
export const GATE_G5: Gate = {
  id: "G5",
  name: "G5 · Pós-mortem",
  question: "O aprendizado ficou registrado?",
  items: [
    { id: "funcionou", label: "O que funcionou está escrito (ângulo, criativo, preço, público)" },
    { id: "falhou", label: "O que falhou está escrito, com a hipótese que caiu" },
    { id: "padrao", label: "Ao menos uma lição virou padrão para as próximas ofertas" },
  ],
};

/**
 * Portão a atravessar ao mover de uma fase para outra: o da fase que se deixa (tabela da seção 4).
 * Voltar de fase não pede portão. Encerrar antes da Decisão (matar cedo) também não: só pede o motivo.
 */
export function gateFor(from: OfferPhase, to: OfferPhase): Gate | null {
  if (phaseIndex(to) <= phaseIndex(from)) return null;
  if (to === "encerrada" && from !== "decisao") return null;
  return GATE_ON_EXIT[from] ?? null;
}

/** Próxima fase recomendada (a seguinte na ordem), ou null na última. */
export function nextPhase(p: OfferPhase): OfferPhase | null {
  const i = phaseIndex(p);
  return i >= 0 && i < PHASES.length - 1 ? PHASES[i + 1].id : null;
}

export interface GateCheck extends GateItem {
  ok: boolean;
}

/** Recomendação do app a partir do checklist marcado. Quem decide continua sendo o cliente. */
export function gateAdvice(checks: GateCheck[]): { pass: boolean; missing: number; text: string } {
  const missing = checks.filter((c) => !c.ok).length;
  if (!checks.length) return { pass: true, missing: 0, text: "Sem portão nesta passagem." };
  if (missing === 0) return { pass: true, missing, text: "Tudo marcado: o app recomenda passar." };
  return {
    pass: false,
    missing,
    text: `${missing} ${missing === 1 ? "item não marcado" : "itens não marcados"}: o app recomenda resolver antes. Se passar mesmo assim, escreva o motivo.`,
  };
}

// ---------------------------------------------------------------------------
// DNA da oferta (ficha). Formato provisório, a alinhar com o offer-dna.md do Low Ticket OS.
// ---------------------------------------------------------------------------

export const AWARENESS = [
  { id: "inconsciente", label: "Inconsciente", hint: "Não sabe que tem o problema" },
  { id: "problema", label: "Consciente do problema", hint: "Sente a dor, não conhece soluções" },
  { id: "solucao", label: "Consciente da solução", hint: "Sabe que existe solução, não conhece a sua" },
  { id: "produto", label: "Consciente do produto", hint: "Conhece a sua oferta, ainda não comprou" },
  { id: "mais_consciente", label: "Mais consciente", hint: "Só precisa da condição certa" },
] as const;

export const TONES = ["Direto", "Empático", "Provocador", "Educativo", "Storytelling", "Autoridade"] as const;

export interface OfferDna {
  produto?: string; // o que é entregue (formato, tamanho)
  promessa?: string;
  avatar?: string;
  dor?: string;
  desejo?: string;
  mecanismo?: string;
  consciencia?: (typeof AWARENESS)[number]["id"];
  angulo?: string;
  tom?: string;
  provas?: string; // só o que existe de verdade
  objecoes?: string;
  nicho?: string;
  voz?: string; // exemplos reais de texto do cliente: a IA imita o jeito (estudo de 11/11/2026)
}

/** Economia da oferta: os mesmos parâmetros do cálculo da seção 14.8 (lib/economics.ts). */
export type OfferEconomics = EconomicsParams;

export const DNA_FIELDS: { key: keyof OfferDna; label: string; hint: string; long?: boolean }[] = [
  { key: "produto", label: "Produto", hint: "O que a pessoa recebe: formato, tamanho, acesso." },
  { key: "promessa", label: "Promessa", hint: "Resultado específico, com prazo ou situação. Nada genérico.", long: true },
  { key: "avatar", label: "Avatar", hint: "Quem é, onde está, o que já tentou.", long: true },
  { key: "dor", label: "Dor", hint: "O problema com as palavras do avatar.", long: true },
  { key: "desejo", label: "Desejo", hint: "Como fica a vida dele depois.", long: true },
  { key: "mecanismo", label: "Mecanismo", hint: "Por que funciona, e por que é diferente do que ele já tentou.", long: true },
  { key: "angulo", label: "Ângulo principal", hint: "Por onde a comunicação ataca." },
  { key: "provas", label: "Provas que existem", hint: "Só o que é real. O que falta fica [INSERIR ...].", long: true },
  { key: "objecoes", label: "Objeções", hint: "O que impede a compra, e a resposta.", long: true },
  { key: "nicho", label: "Nicho", hint: "Ex.: ansiedade infantil, emagrecimento." },
  { key: "voz", label: "Sua voz", hint: "Cole 2 ou 3 textos seus que funcionaram (anúncio, post, mensagem). A IA escreve do mesmo jeito, sem copiar as frases.", long: true },
];

/** Quanto da ficha está preenchido (0 a 1): os campos de texto mais consciência e tom. */
export function dnaCompleteness(dna: OfferDna): number {
  // "Sua voz" é opcional e não conta para a ficha completa
  const keys = [...DNA_FIELDS.map((f) => f.key).filter((k) => k !== "voz"), "consciencia", "tom"] as (keyof OfferDna)[];
  const filled = keys.filter((k) => String(dna[k] ?? "").trim().length > 0).length;
  return filled / keys.length;
}
