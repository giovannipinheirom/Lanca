import type {
  AdminOverview,
  AdminUser,
  ApiKeyInfo,
  Aspect,
  Branding,
  Carousel,
  CarouselKind,
  CarouselScript,
  ChatMessage,
  CreditPack,
  CopyAngle,
  CopyBrief,
  Page,
  PageEditResult,
  PageRequest,
  CopyVariation,
  CreativeRequest,
  Generation,
  Influencer,
  InfluencerRequest,
  InputImage,
  VideoRequest,
  VideoStatus,
  PhotoRequest,
  Template,
  ThumbDna,
  ThumbRequest,
  YoutubeVideo,
  LedgerEntry,
  PaymentEvent,
  PaymentProduct,
  Plan,
  Profile,
  Provider,
  Tool,
  ToolAccess,
  ToolId,
  Training,
} from "../types";
import type { LandingContent } from "../landing";
import type { GateCheck, GateId, OfferPhase } from "../offerMethod";
import type {
  Experiment, ExperimentMetric, Hypothesis, KnowledgeDoc, MethodAction, Offer, OfferDecision, OfferEvent, OfferPatch, OfferRadarRef,
  Pattern, Postmortem,
} from "../types";
import type { MetricRow, Metrics } from "../economics";
import type { MiningRun, RadarOffer, RadarRow, RadarSnapshot, RadarStatus, RadarWatch, WatchStatus } from "../radar";

export interface SessionUser {
  id: string;
  email: string;
}

// Tudo o que as telas precisam do servidor. Há duas implementações:
// Supabase (produção) e local (modo demonstração, sem servidor).
export interface Backend {
  mode: "supabase" | "demo";

  // Autenticação
  getSessionUser(): Promise<SessionUser | null>;
  onAuthChange(cb: (user: SessionUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<void>;
  signUp(fullName: string, email: string, password: string, origin?: { heard_from?: string; attribution?: Record<string, string> }): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;

  // Conta
  getMyProfile(): Promise<Profile>;
  updateMyProfile(patch: { full_name?: string; avatar_url?: string | null; face_consent_at?: string; nichos_interesse?: string[] }): Promise<void>;
  getMyAccess(): Promise<ToolAccess[]>;
  listMyLedger(): Promise<LedgerEntry[]>;
  listMyKeys(): Promise<ApiKeyInfo[]>;
  saveKey(provider: Provider, key: string): Promise<void>;
  deleteKey(provider: Provider): Promise<void>;
  // Provedores de IA que funcionam para o cliente agora: chave da plataforma ou, no BYOK, as dele
  availableProviders(): Promise<Provider[]>;

  // Gerações e Biblioteca
  listMyGenerations(opts?: { tool?: ToolId; savedOnly?: boolean; limit?: number; offerId?: string }): Promise<Generation[]>;
  updateGeneration(id: string, patch: { title?: string; saved?: boolean; hidden?: boolean }): Promise<void>;

  // Criativos (Fase 2)
  generateCreative(req: CreativeRequest): Promise<Generation>;
  copyMasters(opts: { audience: string; count: number; model: string; context?: string }): Promise<CopyVariation[]>;
  listTemplates(tool: ToolId): Promise<Template[]>;
  setFavorite(templateId: string, favorite: boolean): Promise<void>;

  // Thumbnails e Fotos Pro (Fase 3)
  generateImage(req: ThumbRequest | PhotoRequest): Promise<Generation>;
  analyzeThumbnail(opts: { reference: InputImage | null; reference_url: string | null; model: string }): Promise<ThumbDna>;
  youtubeSearch(q: string): Promise<YoutubeVideo[]>;

  // Robô de Copy e Assistente (Fase 4)
  copyAngles(opts: { brief: CopyBrief; model: string; exclude?: string[] }): Promise<CopyAngle[]>;
  writeCopy(opts: { brief: CopyBrief; model: string; angle: CopyAngle; previous?: { main: string; feedback: string } }): Promise<Generation>;
  assistantChat(opts: { messages: ChatMessage[]; model: string }): Promise<string>;

  // Páginas (Fase 5)
  listPages(): Promise<Page[]>;
  createPage(p: { name: string; html: string }): Promise<Page>;
  savePage(id: string, patch: { name?: string; html?: string }): Promise<void>;
  deletePage(id: string): Promise<void>;
  publishPage(id: string, slug: string | null): Promise<Page>;
  getPublishedPage(slug: string): Promise<{ name: string; html: string } | null>;
  uploadAsset(image: InputImage, folder: "paginas" | "carrosseis" | "influencer"): Promise<string>;
  generatePage(req: PageRequest): Promise<Page>;
  editPageAi(opts: { model: string; instruction: string; css: string; html: string; scope: "page" | "section" }): Promise<PageEditResult>;
  addPageSection(opts: { model: string; instruction: string; css: string; sections: string[]; about: string }): Promise<PageEditResult>;

  // Carrosséis (Fase 6)
  listCarousels(kind: CarouselKind): Promise<Carousel[]>;
  createCarousel(c: Pick<Carousel, "kind" | "name" | "template" | "format" | "data" | "caption">): Promise<Carousel>;
  saveCarousel(id: string, patch: Partial<Pick<Carousel, "name" | "format" | "data" | "caption">>): Promise<void>;
  deleteCarousel(id: string): Promise<void>;
  carouselScript(opts: { kind: CarouselKind; model: string; topic: string; copy: string; template: string; count: number; tone: string; cta: string; author: string; goal?: string }): Promise<CarouselScript>;
  carouselCaption(opts: { model: string; slides: { title: string; body: string }[]; tone: string; cta: string }): Promise<string>;
  carouselImage(opts: { kind: CarouselKind; model: string; prompt: string; aspect: Aspect }): Promise<Generation>;

  // Influencer IA e Vídeos (Fase 7)
  listInfluencers(): Promise<Influencer[]>;
  listPublicInfluencers(): Promise<Influencer[]>;
  getInfluencer(id: string): Promise<Influencer>;
  createInfluencer(req: InfluencerRequest): Promise<Influencer>;
  influencerPhoto(opts: { model: string; influencer_id: string; tag: string; style: string; instructions: string; product: InputImage | null }): Promise<Generation>;
  updateInfluencer(id: string, patch: Partial<Pick<Influencer, "name" | "niche" | "bio" | "photos" | "cover_url" | "public">>): Promise<void>;
  deleteInfluencer(id: string): Promise<void>;
  cloneInfluencer(id: string): Promise<Influencer>;
  videoScript(opts: { model: string; description: string; language: string; emotion: string }): Promise<string>;
  startVideo(req: VideoRequest): Promise<Generation>;
  videoStatus(generationId: string): Promise<VideoStatus>;

  // Catálogo e conteúdo
  getBranding(): Promise<Branding>;
  listTools(): Promise<Tool[]>;
  listPlans(): Promise<Plan[]>;
  listCreditPacks(): Promise<CreditPack[]>;
  listTrainings(): Promise<Training[]>;
  getLanding(): Promise<Partial<LandingContent>>;

  // Admin
  adminOverview(): Promise<AdminOverview>;
  adminListUsers(): Promise<AdminUser[]>;
  adminUpdateUser(id: string, patch: { role?: Profile["role"]; status?: Profile["status"]; full_name?: string }): Promise<void>;
  adminSetPlan(id: string, planId: string): Promise<void>;
  adminAdjustCredits(id: string, delta: number, reason: string): Promise<void>;
  adminSetUserTool(id: string, tool: ToolId, enabled: boolean): Promise<void>;
  adminSavePlan(plan: Plan): Promise<void>;
  adminDeletePlan(id: string): Promise<void>;
  adminSaveTool(tool: Tool): Promise<void>;
  adminSaveCreditPack(p: Omit<CreditPack, "id"> & { id?: string }): Promise<void>;
  adminDeleteCreditPack(id: string): Promise<void>;
  adminSaveBranding(branding: Branding): Promise<void>;
  adminSaveLanding(content: Partial<LandingContent>): Promise<void>;
  adminUploadLogo(file: File): Promise<string>;
  adminSaveTraining(t: Omit<Training, "id"> & { id?: string }): Promise<void>;
  adminDeleteTraining(id: string): Promise<void>;
  adminListTemplates(tool: ToolId): Promise<Template[]>;
  adminSaveTemplate(t: Omit<Template, "id" | "uses" | "likes" | "favorite" | "created_at"> & { id?: string }): Promise<void>;
  adminDeleteTemplate(id: string): Promise<void>;
  adminUploadTemplateImage(file: File): Promise<string>;
  adminListPaymentProducts(): Promise<PaymentProduct[]>;
  adminSavePaymentProduct(p: Omit<PaymentProduct, "id"> & { id?: string }): Promise<void>;
  adminDeletePaymentProduct(id: string): Promise<void>;
  adminListPaymentEvents(): Promise<PaymentEvent[]>;
  webhookUrl(provider: string): string;

  // Radar de ofertas (F1). Leitura só para o admin e planos com radar; a data da última atualização, para todos.
  radarStatus(): Promise<RadarStatus>;
  listRadarOffers(): Promise<RadarOffer[]>;
  listRadarSnapshots(): Promise<RadarSnapshot[]>;
  // Minha lista do radar (0031): só as do próprio cliente
  listRadarWatch(): Promise<RadarWatch[]>;
  saveRadarWatch(offerKey: string, patch: { status?: WatchStatus; nota?: string }): Promise<RadarWatch>;
  removeRadarWatch(offerKey: string): Promise<void>;
  adminListMiningRuns(): Promise<MiningRun[]>;
  /** Grava as linhas já validadas (upsert por data + oferta). */
  adminUploadMining(file: { name: string; notes: string }, rows: RadarRow[]): Promise<{ inserted: number; replaced: number }>;

  // Ofertas (F2). A fase só muda por moveOfferPhase, que grava o histórico com o checklist do portão.
  listOffers(): Promise<Offer[]>;
  getOffer(id: string): Promise<Offer | null>;
  createOffer(o: { nome: string; origem: "radar" | "zero"; radar_ref?: OfferRadarRef | null; dna?: Offer["dna"] }): Promise<Offer>;
  updateOffer(id: string, patch: OfferPatch): Promise<Offer>;
  moveOfferPhase(id: string, to: OfferPhase, gate: GateId | null, checklist: GateCheck[], note: string): Promise<Offer>;
  listOfferEvents(offerId: string): Promise<OfferEvent[]>;

  // F3: ferramentas com a oferta, hipóteses e base de conhecimento
  listMethodActions(): Promise<MethodAction[]>;
  adminSaveMethodAction(a: MethodAction): Promise<void>;
  listHypotheses(offerId: string): Promise<Hypothesis[]>;
  createHypothesis(h: Pick<Hypothesis, "offer_id" | "angulo" | "consciencia" | "hipotese" | "refutada_se">): Promise<Hypothesis>;
  updateHypothesis(id: string, patch: Partial<Pick<Hypothesis, "status" | "angulo" | "hipotese" | "refutada_se">>): Promise<void>;
  /** Só o modo demonstração usa: no Supabase quem liga a geração à oferta é o servidor. */
  attachGenerationToOffer(generationId: string, offerId: string, hypothesisId: string | null): Promise<void>;
  adminListKnowledge(): Promise<KnowledgeDoc[]>;
  adminSaveKnowledge(doc: Omit<KnowledgeDoc, "updated_at">): Promise<void>;

  // F4: análise e modelagem (IA, 1 crédito cada)
  analyzeOffer(opts: { offerId: string; model: string; material: string; foco: string }): Promise<Generation>;
  buildOffer(opts: { offerId: string; model: string; instrucoes: string }): Promise<Generation>;

  // F5: resultados e consultor
  listExperiments(offerId: string): Promise<Experiment[]>;
  createExperiment(e: Pick<Experiment, "offer_id" | "nome" | "inicio" | "orcamento">): Promise<Experiment>;
  updateExperiment(id: string, patch: Partial<Pick<Experiment, "nome" | "fim" | "orcamento" | "status">>): Promise<void>;
  listExperimentMetrics(experimentId: string): Promise<ExperimentMetric[]>;
  /** Upsert por teste + fonte + data + anúncio: subir o mesmo relatório substitui, não soma. */
  uploadExperimentMetrics(experimentId: string, rows: MetricRow[]): Promise<{ inserted: number; replaced: number }>;
  listDecisions(offerId: string): Promise<OfferDecision[]>;
  createDecision(d: Pick<OfferDecision, "offer_id" | "experiment_id" | "decisao" | "motivo" | "acao" | "confianca" | "por_que_nao">): Promise<OfferDecision>;
  advise(opts: { offerId: string; experimentId: string; model: string }): Promise<{ decision: OfferDecision; metrics: Metrics }>;

  // F6: pós-mortem e padrões
  getPostmortem(offerId: string): Promise<Postmortem | null>;
  savePostmortem(p: Pick<Postmortem, "offer_id" | "resumo" | "funcionou" | "falhou" | "licoes">): Promise<Postmortem>;
  listPatterns(): Promise<Pattern[]>;
  createPattern(p: Pick<Pattern, "tipo" | "texto" | "origem" | "offer_id"> & { global?: boolean }): Promise<Pattern>;
  updatePattern(id: string, patch: Partial<Pick<Pattern, "texto" | "tipo" | "ativo">>): Promise<void>;

  // F7: portal do cliente do Stripe (trocar cartão, ver faturas, cancelar). Devolve o endereço.
  openBillingPortal(returnUrl: string): Promise<string>;
  // Cancelar em 1 clique (§4 do briefing de 12/11): assinatura termina no fim do período pago. Devolve até quando vale.
  cancelSubscription(reason?: string): Promise<{ access_until: string | null }>;
  // Medição (§5): evento de produto do usuário logado. Sem sessão, não grava.
  trackEvent(name: string, props?: Record<string, unknown>): Promise<void>;
  // Checkout de resposta direta (§3): sessão do Stripe do Lança Radar (trial + bump), leitura da sessão no
  // /obrigado, upgrade de 1 clique para o Pro e downsell de 20 créditos com o cartão salvo.
  startCheckout(o: { interval: "month" | "year"; bump: boolean; fbp?: string; fbc?: string; source_url?: string }): Promise<{ url: string }>;
  checkoutSession(sessionId: string): Promise<{ status: string; mode: string; amount: number; currency: string; trial: boolean; email: string | null }>;
  upgradeToPro(sessionId?: string): Promise<void>;
  buyDownsellCredits(sessionId?: string): Promise<{ credits: number }>;
}
