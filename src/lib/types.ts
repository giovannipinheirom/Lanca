import type { GateCheck, GateId, OfferDna, OfferEconomics, OfferPhase } from "./offerMethod";
import type { Advice, Analysis, OfferBuild } from "../../supabase/functions/_shared/method.ts";
import type { MetricRow, Metrics } from "./economics";
export type ToolId =
  | "criativos"
  | "carrosseis"
  | "videos"
  | "thumbnails"
  | "paginas"
  | "copies"
  | "influencer"
  | "fotos"
  | "slides"
  | "editor";

export interface Tool {
  id: ToolId;
  name: string;
  description: string;
  enabled: boolean;
  coming_soon: boolean;
  credit_cost: number;
  // Ações extras com IA: edição/seção de página, legenda IA, imagem dentro de carrossel ou slide
  extra_credit_cost: number;
  free_trials: number;
  price_cents: number | null;
  checkout_url: string | null;
  // Compra avulsa (funil por ferramenta): créditos que ela libera e repõe a cada mês,
  // se é assinatura mensal ou pagamento único, e o texto de venda do cadeado
  included_credits: number;
  recurring: boolean;
  pitch: string;
  sort: number;
}

// Recarga de créditos vendida pelo link de checkout (a venda chega pelo webhook)
export interface CreditPack {
  id: string;
  name: string;
  credits: number;
  price_cents: number;
  checkout_url: string | null;
  highlight: boolean;
  active: boolean;
  sort: number;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  price_cents: number;
  byok: boolean;
  initial_credits: number;
  monthly_credits: number;
  tools: ToolId[];
  checkout_url: string | null;
  highlight: boolean;
  active: boolean;
  sort: number;
  radar: boolean; // inclui o radar de ofertas inteiro
  annual_price_cents?: number | null; // anual em pagamento único (só para mostrar)
  credits_unlock?: boolean; // depois do uso grátis, ferramenta fora do plano funciona com créditos avulsos (Lança Radar)
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  role: "user" | "admin";
  status: "active" | "blocked";
  plan_id: string;
  credits: number;
  created_at: string;
  // F7 (0021)
  stripe_customer_id?: string | null;
  plan_paid_until?: string | null; // plano pago de uma vez (anual no Pix)
  plan_cancel_at?: string | null; // cancelou: o acesso continua até esta data
  heard_from?: string | null; // "Como você conheceu o Lança?" (0028)
  nichos_interesse?: string[]; // nichos que o cliente acompanha no radar (0032)
  attribution?: Record<string, string>; // primeiro toque: UTM, fbclid, página de entrada (0028)
  face_consent_at?: string | null; // consentimento LGPD para enviar fotos de rosto
}

export type AccessStatus = "full" | "trial" | "locked" | "disabled";
export interface ToolAccess {
  tool_id: ToolId;
  status: AccessStatus;
  trials_left: number;
}

export type GenerationKind = "image" | "video" | "text" | "page" | "carousel" | "slides";
export interface Generation {
  id: string;
  user_id: string;
  tool_id: ToolId;
  title: string;
  kind: GenerationKind;
  file_url: string | null;
  thumb_url: string | null;
  mode: "plan" | "tool" | "trial" | "admin";
  credits_spent: number;
  saved: boolean;
  hidden: boolean;
  created_at: string;
  content?: Record<string, unknown> | null;
  offer_id?: string | null; // gerada de dentro de uma oferta (F3)
  hypothesis_id?: string | null;
}

export interface LedgerEntry {
  id: number;
  user_id: string;
  delta: number;
  reason: string;
  created_at: string;
}

export type Provider = "openai" | "google";
export interface ApiKeyInfo {
  provider: Provider;
  last4: string;
  created_at: string;
}

export interface Branding {
  app_name: string;
  tagline: string;
  logo_url: string | null;
  primary_color: string;
  accent_color: string;
  font_display: string;
  support_url: string | null;
}

export interface Training {
  id: string;
  title: string;
  description: string;
  video_url: string;
  sort: number;
  published: boolean;
}

export type PaymentProvider = "hotmart" | "kiwify" | "ticto" | "stripe" | "outro";
export interface PaymentProduct {
  id: string;
  provider: PaymentProvider;
  external_product_id: string;
  label: string;
  grant_type: "plan" | "tool" | "credits" | "kit"; // kit: order bump com as 3 ofertas da semana (0030)
  grant_value: string | null;
  credits: number;
  active: boolean;
  months?: number | null; // pagamento único que vale N meses (anual no Pix = 12)
}

export interface PaymentEvent {
  id: number;
  provider: string;
  event: string;
  email: string | null;
  product_id: string | null;
  status: string;
  detail: string | null;
  created_at: string;
}

export interface AdminOverview {
  total_users: number;
  active_users: number;
  mrr_cents: number;
  generations_30d: number;
}

export interface AdminUser extends Profile {
  tools: ToolId[];
}

export interface Template {
  id: string;
  tool_id: ToolId;
  name: string;
  category: string;
  image_url: string;
  prompt: string;
  uses: number;
  sort: number;
  active: boolean;
  description: string;
  likes: number;
  created_at?: string;
  favorite?: boolean;
  html?: string | null; // templates de Páginas
}

// Páginas (Fase 5)
export interface Page {
  id: string;
  user_id: string;
  name: string;
  html: string;
  slug: string | null;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface PageBrief {
  name: string;
  about: string;
  copy: string;
  checkout_url: string;
  style: string;
  color: string;
}

export interface PageRequest {
  mode: "zero" | "clone" | "remix";
  model: string;
  brief: PageBrief;
  prompt: string;
  image: InputImage | null;
  reference_url: string | null;
  template_html: string | null;
  assets: string[];
}

export interface PageEditResult {
  css: string;
  html: string;
}

export interface ThumbDna {
  resumo: string;
  layout: string;
  cores: string[];
  tipografia: string;
  emocao: string;
  elementos: string[];
}

export interface YoutubeVideo {
  id: string;
  title: string;
  channel: string;
  thumb: string;
}

export interface ThumbRequest {
  tool: "thumbnails";
  model: string;
  title: string;
  subtitle: string;
  highlight: string;
  topic: string;
  instructions: string;
  reference: InputImage | null;
  reference_url: string | null;
  dna: ThumbDna | null;
  person: InputImage | null;
  variation: number;
}

export interface PhotoRequest {
  tool: "fotos";
  model: string;
  title: string;
  aspect: Aspect;
  people: InputImage[];
  template_id: string | null;
  expression: string;
  angle: string;
  lens: string;
  lighting: string;
  scene: string;
  instructions: string;
  variation: number;
}

// Imagem enviada para a IA (base64 sem o prefixo data:)
export interface InputImage {
  mime: string;
  data: string;
}

export type Aspect = "1:1" | "4:5" | "9:16" | "16:9";
export type CreativeMode = "scratch" | "clone" | "remix" | "base" | "edit";

export interface CreativeRequest {
  mode: CreativeMode;
  model: string;
  aspect: Aspect;
  headline: string;
  subheadline: string;
  people: InputImage[];
  product: InputImage | null;
  logo: InputImage | null;
  reference: InputImage | null;
  reference_url: string | null;
  template_id: string | null;
  elements: string[];
  variation: number;
  instructions: string;
  batch_id: string;
}

export interface CopyVariation {
  headline: string;
  subheadline: string;
  angle: string;
  master: string;
}

// Robô de Copy (Fase 4). Os IDs estão em src/tools/copies/options.ts
export interface CopyBrief {
  type: string;
  tone: string;
  size: string;
  media: string;
  approach: string;
  copywriter: string;
  product: string;
  avatar: string;
  pain: string;
  promise: string;
  big_idea: string;
  red_line: string;
  context: string;
}

export interface CopyAngle {
  title: string;
  tags: string[];
  description: string;
  tension: string;
  promise: string;
  avoid: string;
  recommended?: boolean;
}

// Fica em generations.content das gerações de Copies
export interface CopyResult {
  title: string;
  main: string;
  variations: { label: string; text: string }[];
  checklist: { item: string; ok: boolean; note: string }[];
  headlines: { headline: string; subheadline: string }[];
  /** De onde veio o texto: a oferta cujo DNA entrou e se a voz do autor foi usada (gravado pelo servidor) */
  origem?: { oferta: string; voz: boolean };
  brief?: CopyBrief;
  angle?: CopyAngle;
  copywriter?: string;
  type_label?: string;
  feedback?: string | null;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

// Carrosséis (Fase 6). Posições e tamanhos em % do slide; fontes em px na base de 1080 de largura
export type CarouselFormat = "1:1" | "4:5" | "9:16" | "3:4" | "16:9";

export interface CarouselLayer {
  id: string;
  type: "text" | "image" | "shape" | "author";
  role?: "title" | "body" | "alt" | "label";
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
  text?: string;
  size?: number;
  weight?: number;
  color?: string;
  align?: "left" | "center" | "right";
  font?: string;
  shadow?: boolean;
  italic?: boolean;
  uppercase?: boolean;
  lineHeight?: number;
  bg?: string;
  radius?: number;
  src?: string;
  fit?: "cover" | "contain";
  zoom?: number;
  fill?: string;
  variant?: "badge" | "tweet";
}

export interface CarouselSlide {
  id: string;
  layout: "capa" | "conteudo" | "cta";
  bg: { color: string; image: string | null; x: number; y: number; zoom: number; overlay: number; overlayColor: string };
  layers: CarouselLayer[];
  notes?: string; // Slides: o que o apresentador fala neste slide
}

export interface CarouselData {
  author: { name: string; handle: string; avatar: string | null; show: boolean };
  slides: CarouselSlide[];
}

export interface Carousel {
  id: string;
  user_id: string;
  kind: CarouselKind;
  name: string;
  template: string;
  format: CarouselFormat;
  data: CarouselData;
  caption: string;
  created_at: string;
  updated_at: string;
}

export interface CarouselScript {
  title: string;
  slides: { role: "capa" | "conteudo" | "cta"; title: string; body: string; alt: string; notes?: string }[];
  caption: string;
}

// Slides (Fase 8) usam o mesmo motor dos carrosséis
export type CarouselKind = "carrossel" | "slides";

// Influencer IA (Fase 7)
export interface InfluencerPhoto {
  url: string;
  tag: string;
  generation_id?: string;
}

export interface Influencer {
  id: string;
  user_id: string;
  name: string;
  niche: string;
  bio: string;
  age: number | null;
  gender: string;
  appearance: string;
  dna: Record<string, unknown>;
  refs: string[];
  photos: InfluencerPhoto[];
  cover_url: string | null;
  public: boolean;
  created_at: string;
  updated_at: string;
}

export interface InfluencerRequest {
  model: string;
  mode: "upload" | "describe" | "combine";
  name: string;
  niche: string;
  bio: string;
  age: number | null;
  gender: string;
  appearance: string;
  refs: string[];
}

// Vídeos (Fase 7)
export interface VideoRequest {
  model: string;
  op: "new" | "refine" | "extend" | "vary";
  parent_id?: string;
  instruction?: string;
  mode: "texto" | "influencer" | "imagem" | "ugc" | "storyboard";
  description: string;
  style: string;
  aspect: "9:16" | "16:9";
  resolution: "720p" | "1080p";
  script: string;
  language: string;
  emotion: string;
  voice: string;
  ambience: string;
  image: InputImage | null;
  influencer_id: string | null;
}

export interface VideoStatus {
  status: "processing" | "done" | "failed";
  generation?: Generation;
  error?: string;
}

// Erro de geração com código para a tela reagir (ex.: pausar o lote sem créditos)
export class GenerationError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

// Ofertas (F2): cada oferta do cliente é um projeto que avança por fases (lib/offerMethod.ts)
export interface OfferRadarRef {
  offer_key: string;
  oferta: string;
  anunciante: string;
  page_id: string;
  nicho: string;
  link_ad_library: string;
  anuncios_ativos: number;
  ultima_data: string;
  variacao: number | null;
  link_anuncio?: string | null; // um anúncio da oferta na Biblioteca (0031)
  url_destino?: string | null; // site de destino desse anúncio (0031)
}

export interface Offer {
  id: string;
  user_id: string;
  nome: string;
  fase: OfferPhase;
  origem: "radar" | "zero";
  radar_ref: OfferRadarRef | null;
  dna: OfferDna;
  economics: OfferEconomics;
  prelaunch: OfferPrelaunch;
  archived_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OfferEvent {
  id: number;
  offer_id: string;
  de: OfferPhase | null;
  para: OfferPhase;
  portao: GateId | null;
  checklist: GateCheck[];
  nota: string;
  created_at: string;
}

export type OfferPatch = Partial<Pick<Offer, "nome" | "dna" | "economics" | "archived_at" | "prelaunch">>;

/** Checklist do G3 em andamento (aba Pré-lançamento): item -> marcado e nota; mais os links conferidos. */
export interface OfferPrelaunch {
  items?: Record<string, { ok: boolean; nota?: string }>;
  checkout_url?: string;
  pagina_url?: string;
}

// ---------------------------------------------------------------- F3 a F6
export type MethodActionId = "analise" | "modelagem" | "consultor";
export const METHOD_ACTIONS: MethodActionId[] = ["analise", "modelagem", "consultor"];

/** Ação de IA do método (tabela tools, kind = 'action'): tem custo e acesso por plano, mas não é ferramenta. */
export interface MethodAction {
  id: MethodActionId;
  name: string;
  description: string;
  enabled: boolean;
  credit_cost: number;
  sort: number;
}

export interface Hypothesis {
  id: string;
  offer_id: string;
  user_id: string;
  generation_id: string | null;
  angulo: string;
  consciencia: string;
  hipotese: string;
  refutada_se: string;
  status: "aberta" | "confirmada" | "refutada";
  created_at: string;
}

export interface Experiment {
  id: string;
  offer_id: string;
  user_id: string;
  nome: string;
  inicio: string;
  fim: string | null;
  orcamento: number | null;
  status: "ativo" | "encerrado";
  created_at: string;
}

export interface ExperimentMetric extends MetricRow {
  id: number;
  experiment_id: string;
}

export type DecisionKind = "continuar" | "matar" | "escalar" | "coletar_dados";

export interface OfferDecision {
  id: string;
  offer_id: string;
  experiment_id: string | null;
  user_id: string;
  decisao: DecisionKind;
  motivo: string;
  acao: string;
  confianca: number;
  por_que_nao: string;
  fatos: string[];
  hipoteses: { texto: string; como_testar: string }[];
  metricas: Partial<Metrics>;
  origem: "consultor" | "cliente";
  generation_id: string | null;
  created_at: string;
}

export interface Postmortem {
  id: string;
  offer_id: string;
  experiment_id: string | null;
  user_id: string;
  resumo: string;
  funcionou: string;
  falhou: string;
  licoes: string;
  created_at: string;
  updated_at: string;
}

export interface Pattern {
  id: string;
  user_id: string | null; // null = padrão global do admin
  tipo: "vitoria" | "fracasso";
  texto: string;
  origem: string;
  offer_id: string | null;
  ativo: boolean;
  created_at: string;
}

export interface KnowledgeDoc {
  key: string;
  titulo: string;
  conteudo: string;
  ativo: boolean;
  sort: number;
  updated_at: string;
}

export type { Advice, Analysis, OfferBuild };
