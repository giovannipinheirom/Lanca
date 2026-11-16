import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Backend, SessionUser } from "./types";
import { withSignedStorage } from "./signedStorage";
import { upgradeFactoryBranding } from "./seed";
import type {
  Experiment, ExperimentMetric, Hypothesis, KnowledgeDoc, MethodAction, Offer, OfferDecision, OfferEvent, Pattern, Postmortem,
} from "../types";
import type { Metrics } from "../economics";
import { offerKey, type RadarOffer, type RadarSnapshot, type RadarStatus, type RadarWatch } from "../radar";
import type { LandingContent } from "../landing";
import { GenerationError, type AdminUser, type Branding, type Carousel, type CarouselScript, type CreditPack, type CopyAngle, type CopyVariation, type Generation, type Influencer, type VideoStatus, type Page, type PageEditResult, type Plan, type Profile, type Provider, type Template, type ThumbDna, type Tool, type ToolId, type YoutubeVideo } from "../types";

// Chama uma Edge Function e transforma a resposta de erro em GenerationError
async function invoke<T>(sb: SupabaseClient, name: string, body: object): Promise<T> {
  const { data, error } = await sb.functions.invoke(name, { body });
  if (error) {
    const payload = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new GenerationError(payload?.error ?? "Não foi possível falar com o servidor. Tente de novo.", payload?.code);
  }
  if (data?.error) throw new GenerationError(data.error, data.code);
  return data as T;
}


// Mensagens das regras de oferta (as mesmas exceções de move_offer_phase no SQL)
const OFFER_ERRORS: Record<string, string> = {
  OFFER_NOT_FOUND: "Oferta não encontrada.",
  OFFER_ARCHIVED: "Esta oferta está arquivada. Desarquive para mudar de fase.",
  SAME_PHASE: "A oferta já está nesta fase.",
  BAD_PHASE: "Fase inválida.",
};
const offerError = (msg: string) => new Error(Object.entries(OFFER_ERRORS).find(([k]) => msg.includes(k))?.[1] ?? msg);

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export function createSupabaseBackend(url: string, anonKey: string): Backend {
  const sb: SupabaseClient = createClient(url, anonKey);

  const uid = async () => {
    const { data } = await sb.auth.getUser();
    if (!data.user) throw new Error("Sessão expirada");
    return data.user.id;
  };

  const toSession = (u: { id: string; email?: string } | null | undefined): SessionUser | null =>
    u ? { id: u.id, email: u.email ?? "" } : null;

  const backend: Backend = {
    mode: "supabase",

    async getSessionUser() {
      const { data } = await sb.auth.getSession();
      return toSession(data.session?.user);
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, session) => cb(toSession(session?.user)));
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos" : error.message);
    },
    async signUp(fullName, email, password, origin) {
      const { error } = await sb.auth.signUp({ email, password, options: { data: { full_name: fullName, heard_from: origin?.heard_from ?? null, attribution: origin?.attribution ?? {} } } });
      if (error) throw new Error(error.message);
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + "/login" });
      if (error) throw new Error(error.message);
    },
    async signOut() {
      await sb.auth.signOut();
    },

    async getMyProfile() {
      return must(await sb.from("profiles").select("*").eq("id", await uid()).single()) as Profile;
    },
    async updateMyProfile(patch) {
      must(await sb.from("profiles").update(patch).eq("id", await uid()));
    },
    async getMyAccess() {
      return must(await sb.rpc("my_tool_access"));
    },
    async listMyLedger() {
      return must(await sb.from("credit_ledger").select("*").eq("user_id", await uid()).order("created_at", { ascending: false }).limit(100));
    },
    async listMyKeys() {
      return must(await sb.from("api_keys").select("provider, last4, created_at").eq("user_id", await uid()));
    },
    async saveKey(provider, key) {
      const { data, error } = await sb.functions.invoke("api-keys", { body: { provider, key } });
      if (error) {
        const msg = await (error as { context?: Response }).context?.json?.().catch(() => null);
        throw new Error(msg?.error ?? "Não foi possível salvar a chave");
      }
      if (data?.error) throw new Error(data.error);
    },
    async deleteKey(provider) {
      const { error } = await sb.functions.invoke("api-keys", { method: "DELETE", body: { provider } });
      if (error) throw new Error("Não foi possível remover a chave");
    },

    async availableProviders() {
      const { data: prof } = await sb.from("profiles").select("plans(byok)").eq("id", await uid()).single();
      if ((prof as { plans?: { byok?: boolean } | null } | null)?.plans?.byok) {
        const keys = (must(await sb.from("api_keys").select("provider").eq("user_id", await uid())) as { provider: Provider }[]).map((k) => k.provider);
        return keys.length ? keys : ["google"];
      }
      const { data, error } = await sb.functions.invoke<{ platform: Record<Provider, boolean> }>("api-keys", { method: "GET" });
      // Sem resposta (função antiga ou fora do ar): não esconde nada
      if (error || !data?.platform) return ["google", "openai"];
      return (["google", "openai"] as Provider[]).filter((p) => data.platform[p]);
    },
    async listMyGenerations(opts = {}) {
      let q = sb.from("generations").select("*").eq("user_id", await uid()).eq("hidden", false).order("created_at", { ascending: false });
      if (opts.tool) q = q.eq("tool_id", opts.tool);
      if (opts.savedOnly) q = q.eq("saved", true);
      if (opts.limit) q = q.limit(opts.limit);
      // Ações de IA do método só aparecem na página da oferta, não na biblioteca
      q = opts.offerId ? q.eq("offer_id", opts.offerId) : q.not("tool_id", "in", "(analise,modelagem,consultor)");
      return must(await q) as Generation[];
    },
    async updateGeneration(id, patch) {
      must(await sb.from("generations").update(patch).eq("id", id));
    },

    async generateCreative(req) {
      const res = await invoke<{ generation: Generation }>(sb, "generate-creative", req);
      return res.generation;
    },
    async copyMasters(opts) {
      const res = await invoke<{ variations: CopyVariation[] }>(sb, "copy-masters", opts);
      return res.variations;
    },
    async generateImage(req) {
      const res = await invoke<{ generation: Generation }>(sb, "generate-image", req);
      return res.generation;
    },
    async analyzeThumbnail(opts) {
      const res = await invoke<{ dna: ThumbDna }>(sb, "analyze-thumbnail", opts);
      return res.dna;
    },
    async youtubeSearch(q) {
      const res = await invoke<{ videos: YoutubeVideo[] }>(sb, "youtube-search", { q });
      return res.videos;
    },
    async copyAngles(opts) {
      const res = await invoke<{ angles: CopyAngle[] }>(sb, "generate-copy", { action: "angles", ...opts });
      return res.angles;
    },
    async writeCopy(opts) {
      const res = await invoke<{ generation: Generation }>(sb, "generate-copy", { action: "write", ...opts });
      return res.generation;
    },
    async assistantChat(opts) {
      const res = await invoke<{ reply: string }>(sb, "assistant-chat", opts);
      return res.reply;
    },

    async listPages() {
      return must(await sb.from("pages").select("*").eq("user_id", await uid()).order("updated_at", { ascending: false })) as Page[];
    },
    async createPage(p) {
      return must(await sb.from("pages").insert({ ...p, user_id: await uid() }).select().single()) as Page;
    },
    async savePage(id, patch) {
      must(await sb.from("pages").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
    },
    async deletePage(id) {
      must(await sb.from("pages").delete().eq("id", id));
    },
    async publishPage(id, slug) {
      const patch = slug ? { slug, published: true } : { published: false };
      const res = await sb.from("pages").update(patch).eq("id", id).select().single();
      if (res.error?.code === "23505") throw new Error("Esse endereço já está em uso. Escolha outro.");
      return must(res) as Page;
    },
    async getPublishedPage(slug) {
      const rows = must(await sb.rpc("published_page", { p_slug: slug })) as { name: string; html: string }[];
      return rows[0] ?? null;
    },
    async uploadAsset(image, folder) {
      const bin = Uint8Array.from(atob(image.data), (c) => c.charCodeAt(0));
      const ext = image.mime.split("/")[1]?.replace("jpeg", "jpg") ?? "png";
      const path = `${await uid()}/${folder}/assets/${crypto.randomUUID()}.${ext}`;
      // Imagens de página vão para o bucket público (a página publicada abre sem login); o resto fica privado
      const bucket = folder === "paginas" ? "page-assets" : "generations";
      must(await sb.storage.from(bucket).upload(path, new Blob([bin], { type: image.mime }), { contentType: image.mime }));
      return sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    },
    async generatePage(req) {
      const res = await invoke<{ page: Page }>(sb, "generate-page", { action: "create", ...req });
      return res.page;
    },
    async editPageAi(opts) {
      return invoke<PageEditResult>(sb, "generate-page", { action: "edit", ...opts });
    },
    async addPageSection(opts) {
      return invoke<PageEditResult>(sb, "generate-page", { action: "section", ...opts });
    },

    async listCarousels(kind) {
      return must(await sb.from("carousels").select("*").eq("user_id", await uid()).eq("kind", kind).order("updated_at", { ascending: false })) as Carousel[];
    },
    async createCarousel(c) {
      return must(await sb.from("carousels").insert({ ...c, user_id: await uid() }).select().single()) as Carousel;
    },
    async saveCarousel(id, patch) {
      must(await sb.from("carousels").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
    },
    async deleteCarousel(id) {
      must(await sb.from("carousels").delete().eq("id", id));
    },
    async carouselScript(opts) {
      const res = await invoke<{ script: CarouselScript }>(sb, "generate-carousel", { action: "script", ...opts });
      return res.script;
    },
    async carouselCaption(opts) {
      const res = await invoke<{ caption: string }>(sb, "generate-carousel", { action: "caption", ...opts });
      return res.caption;
    },
    async carouselImage(opts) {
      const res = await invoke<{ generation: Generation }>(sb, "generate-carousel", { action: "image", ...opts });
      return res.generation;
    },

    async listInfluencers() {
      return must(await sb.from("influencers").select("*").eq("user_id", await uid()).order("updated_at", { ascending: false })) as Influencer[];
    },
    async listPublicInfluencers() {
      return must(await sb.from("influencers").select("*").eq("public", true).order("created_at")) as Influencer[];
    },
    async getInfluencer(id) {
      return must(await sb.from("influencers").select("*").eq("id", id).single()) as Influencer;
    },
    async createInfluencer(req) {
      const res = await invoke<{ influencer: Influencer }>(sb, "generate-influencer", { action: "create", ...req });
      return res.influencer;
    },
    async influencerPhoto(opts) {
      const res = await invoke<{ generation: Generation }>(sb, "generate-influencer", { action: "photo", ...opts });
      return res.generation;
    },
    async updateInfluencer(id, patch) {
      must(await sb.from("influencers").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id));
    },
    async deleteInfluencer(id) {
      must(await sb.from("influencers").delete().eq("id", id));
    },
    async cloneInfluencer(id) {
      const res = await invoke<{ influencer: Influencer }>(sb, "generate-influencer", { action: "clone", influencer_id: id });
      return res.influencer;
    },
    async videoScript(opts) {
      const res = await invoke<{ script: string }>(sb, "generate-video", { action: "script", ...opts });
      return res.script;
    },
    async startVideo(req) {
      const res = await invoke<{ generation: Generation }>(sb, "generate-video", { action: "start", ...req });
      return res.generation;
    },
    async videoStatus(generationId) {
      // Não usa invoke(): a resposta "failed" traz um campo error, que invoke() transformaria em exceção
      // (e a tela entenderia como "ainda gerando", ficando presa)
      const { data, error } = await sb.functions.invoke("generate-video", { body: { action: "status", generation_id: generationId } });
      if (error) {
        const payload = await (error as { context?: Response }).context?.json?.().catch(() => null);
        throw new GenerationError(payload?.error ?? "Não foi possível consultar o andamento do vídeo.");
      }
      return data as VideoStatus;
    },
    async listTemplates(tool) {
      const [list, favs] = await Promise.all([
        sb.from("templates").select("*").eq("tool_id", tool).eq("active", true).order("sort"),
        sb.from("template_favorites").select("template_id").eq("user_id", await uid()),
      ]);
      const favSet = new Set((must(favs) as { template_id: string }[]).map((f) => f.template_id));
      return (must(list) as Template[]).map((t) => ({ ...t, favorite: favSet.has(t.id) }));
    },
    async setFavorite(templateId, favorite) {
      const user_id = await uid();
      if (favorite) must(await sb.from("template_favorites").upsert({ user_id, template_id: templateId }));
      else must(await sb.from("template_favorites").delete().eq("user_id", user_id).eq("template_id", templateId));
    },

    async getBranding() {
      return upgradeFactoryBranding(must(await sb.from("branding").select("*").eq("id", 1).single()) as Branding);
    },
    async listTools() {
      return must(await sb.from("tools").select("*").eq("kind", "tool").order("sort")) as Tool[];
    },
    async listPlans() {
      return must(await sb.from("plans").select("*").order("sort")) as Plan[];
    },
    async listCreditPacks() {
      return must(await sb.from("credit_packs").select("*").order("sort")) as CreditPack[];
    },
    async getLanding() {
      const { data } = await sb.from("landing_page").select("content").eq("id", 1).maybeSingle();
      return (data?.content ?? {}) as Partial<LandingContent>;
    },
    async listTrainings() {
      return must(await sb.from("trainings").select("*").order("sort"));
    },

    async adminOverview() {
      return must(await sb.from("admin_overview").select("*").single());
    },
    async adminListUsers() {
      const users = must(await sb.from("profiles").select("*").order("created_at", { ascending: false })) as Profile[];
      const tools = must(await sb.from("user_tools").select("user_id, tool_id")) as { user_id: string; tool_id: ToolId }[];
      return users.map<AdminUser>((u) => ({ ...u, tools: tools.filter((t) => t.user_id === u.id).map((t) => t.tool_id) }));
    },
    async adminUpdateUser(id, patch) {
      must(await sb.from("profiles").update(patch).eq("id", id));
    },
    async adminSetPlan(id, planId) {
      must(await sb.rpc("admin_set_plan", { p_user: id, p_plan: planId }));
    },
    async adminAdjustCredits(id, delta, reason) {
      must(await sb.rpc("admin_adjust_credits", { p_user: id, p_delta: delta, p_reason: reason }));
    },
    async adminSetUserTool(id, tool, enabled) {
      if (enabled) must(await sb.from("user_tools").upsert({ user_id: id, tool_id: tool, source: "admin" }));
      else must(await sb.from("user_tools").delete().eq("user_id", id).eq("tool_id", tool));
    },
    async adminSavePlan(plan) {
      must(await sb.from("plans").upsert(plan));
    },
    async adminDeletePlan(id) {
      must(await sb.from("plans").delete().eq("id", id));
    },
    async adminSaveTool(tool) {
      must(await sb.from("tools").upsert(tool));
    },
    async adminSaveCreditPack(p) {
      must(await sb.from("credit_packs").upsert(p));
    },
    async adminDeleteCreditPack(id) {
      must(await sb.from("credit_packs").delete().eq("id", id));
    },
    async adminSaveLanding(content) {
      must(await sb.from("landing_page").upsert({ id: 1, content, updated_at: new Date().toISOString() }));
    },
    async adminSaveBranding(branding) {
      must(await sb.from("branding").update({ ...branding, updated_at: new Date().toISOString() }).eq("id", 1));
    },
    async adminUploadLogo(file) {
      const path = `logo-${Date.now()}-${file.name.replace(/[^\w.-]/g, "")}`;
      must(await sb.storage.from("branding").upload(path, file, { upsert: true }));
      return sb.storage.from("branding").getPublicUrl(path).data.publicUrl;
    },
    async adminSaveTraining(t) {
      must(await sb.from("trainings").upsert(t));
    },
    async adminDeleteTraining(id) {
      must(await sb.from("trainings").delete().eq("id", id));
    },
    async adminListTemplates(tool) {
      return must(await sb.from("templates").select("*").eq("tool_id", tool).order("sort")) as Template[];
    },
    async adminSaveTemplate(t) {
      must(await sb.from("templates").upsert(t));
    },
    async adminDeleteTemplate(id) {
      must(await sb.from("templates").delete().eq("id", id));
    },
    async adminUploadTemplateImage(file) {
      const path = `${Date.now()}-${file.name.replace(/[^\w.-]/g, "")}`;
      must(await sb.storage.from("templates").upload(path, file, { upsert: true }));
      return sb.storage.from("templates").getPublicUrl(path).data.publicUrl;
    },
    async adminListPaymentProducts() {
      return must(await sb.from("payment_products").select("*").order("provider"));
    },
    async adminSavePaymentProduct(p) {
      must(await sb.from("payment_products").upsert(p));
    },
    async adminDeletePaymentProduct(id) {
      must(await sb.from("payment_products").delete().eq("id", id));
    },
    async adminListPaymentEvents() {
      return must(await sb.from("payment_events").select("id, provider, event, email, product_id, status, detail, created_at").order("created_at", { ascending: false }).limit(100));
    },
    webhookUrl(provider) {
      if (provider === "stripe") return `${url}/functions/v1/stripe-webhook`;
      return `${url}/functions/v1/payment-webhook?provider=${provider}&token=SEU_WEBHOOK_TOKEN`;
    },

    async radarStatus() {
      const rows = must(await sb.rpc("radar_status")) as RadarStatus[];
      return rows[0] ?? { last_date: null, last_upload: null, offers: 0 };
    },
    async listRadarOffers() {
      const rows = must(await sb.from("radar_offers").select("*")) as RadarOffer[];
      return rows.map((r) => ({ ...r, preco: r.preco == null ? null : Number(r.preco), variacao_pct: r.variacao_pct == null ? null : Number(r.variacao_pct) }));
    },
    async listRadarSnapshots() {
      // Paginado: o PostgREST devolve no máximo 1.000 linhas por chamada
      const out: RadarSnapshot[] = [];
      for (let from = 0; ; from += 1000) {
        const page = must(await sb.from("mining_snapshots")
          .select("data, oferta, anunciante, page_id, nicho, anuncios_ativos, familias_vivas, variantes_14d, idade_dias, preco, link_ad_library, link_anuncio, url_destino, offer_key")
          .order("data").order("id").range(from, from + 999)) as RadarSnapshot[];
        out.push(...page.map((r) => ({ ...r, preco: r.preco == null ? null : Number(r.preco) })));
        if (page.length < 1000) return out;
      }
    },
    async listRadarWatch() {
      return must(await sb.from("radar_watch").select("offer_key, status, nota, created_at, updated_at").eq("user_id", await uid()).order("updated_at", { ascending: false })) as RadarWatch[];
    },
    async saveRadarWatch(offerKey, patch) {
      const row = { user_id: await uid(), offer_key: offerKey, updated_at: new Date().toISOString(), ...patch, ...(patch.nota !== undefined ? { nota: patch.nota.slice(0, 2000) } : {}) };
      return must(await sb.from("radar_watch").upsert(row, { onConflict: "user_id,offer_key" }).select("offer_key, status, nota, created_at, updated_at").single()) as RadarWatch;
    },
    async removeRadarWatch(offerKey) {
      must(await sb.from("radar_watch").delete().eq("user_id", await uid()).eq("offer_key", offerKey));
    },
    async adminListMiningRuns() {
      return must(await sb.from("mining_runs").select("*").order("created_at", { ascending: false }).limit(50));
    },
    async adminUploadMining(file, rows) {
      const dates = [...new Set(rows.map((r) => r.data))].sort();
      // Quantas linhas já existiam (mesma data + oferta): o upsert substitui em vez de duplicar
      const existing = new Set<string>();
      for (let i = 0; i < dates.length; i += 50) {
        const found = must(await sb.from("mining_snapshots").select("data, offer_key").in("data", dates.slice(i, i + 50))) as { data: string; offer_key: string }[];
        found.forEach((f) => existing.add(`${f.data}|${f.offer_key}`));
      }
      const run = must(await sb.from("mining_runs").insert({
        file_name: file.name.slice(0, 200), notes: file.notes.slice(0, 1000), rows_count: rows.length,
        min_date: dates[0] ?? null, max_date: dates[dates.length - 1] ?? null, uploaded_by: await uid(),
      }).select("id").single()) as { id: string };
      for (let i = 0; i < rows.length; i += 500) {
        must(await sb.from("mining_snapshots").upsert(rows.slice(i, i + 500).map((r) => ({ ...r, run_id: run.id })), { onConflict: "data,offer_key" }));
      }
      const replaced = rows.filter((r) => existing.has(`${r.data}|${offerKey(r.page_id, r.oferta)}`)).length;
      return { inserted: rows.length - replaced, replaced };
    },

    async listOffers() {
      return must(await sb.from("offers").select("*").eq("user_id", await uid()).order("updated_at", { ascending: false })) as Offer[];
    },
    async getOffer(id) {
      return (must(await sb.from("offers").select("*").eq("id", id).eq("user_id", await uid()).maybeSingle()) as Offer | null) ?? null;
    },
    async createOffer(o) {
      return must(await sb.from("offers").insert({
        user_id: await uid(), nome: o.nome.trim().slice(0, 120), origem: o.origem, radar_ref: o.radar_ref ?? null, dna: o.dna ?? {},
      }).select().single()) as Offer;
    },
    async updateOffer(id, patch) {
      return must(await sb.from("offers").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id).select().single()) as Offer;
    },
    async moveOfferPhase(id, to, gate, checklist, note) {
      const { data, error } = await sb.rpc("move_offer_phase", { p_offer: id, p_to: to, p_gate: gate ?? "", p_checklist: checklist, p_note: note });
      if (error) throw offerError(error.message);
      return data as Offer;
    },
    async listOfferEvents(offerId) {
      return must(await sb.from("offer_events").select("*").eq("offer_id", offerId).order("created_at", { ascending: false })) as OfferEvent[];
    },

    // ---------------------------------------------------------------- F3
    async listMethodActions() {
      return must(await sb.from("tools").select("id, name, description, enabled, credit_cost, sort").eq("kind", "action").order("sort")) as MethodAction[];
    },
    async adminSaveMethodAction(a) {
      must(await sb.from("tools").update({ name: a.name, description: a.description, enabled: a.enabled, credit_cost: a.credit_cost }).eq("id", a.id).eq("kind", "action"));
    },
    async listHypotheses(offerId) {
      return must(await sb.from("hypotheses").select("*").eq("offer_id", offerId).order("created_at", { ascending: false })) as Hypothesis[];
    },
    async createHypothesis(h) {
      return must(await sb.from("hypotheses").insert({ ...h, user_id: await uid() }).select().single()) as Hypothesis;
    },
    async updateHypothesis(id, patch) {
      must(await sb.from("hypotheses").update(patch).eq("id", id));
    },
    async attachGenerationToOffer() {
      // No Supabase a Edge Function já liga a geração à oferta (offerContext.ts)
    },
    async adminListKnowledge() {
      return must(await sb.from("knowledge_docs").select("*").order("sort")) as KnowledgeDoc[];
    },
    async adminSaveKnowledge(doc) {
      must(await sb.from("knowledge_docs").upsert({ ...doc, updated_at: new Date().toISOString() }));
    },

    // ---------------------------------------------------------------- F4
    async analyzeOffer(o) {
      const res = await invoke<{ generation: Generation }>(sb, "analyze-offer", { offer_id: o.offerId, model: o.model, material: o.material, foco: o.foco });
      return res.generation;
    },
    async buildOffer(o) {
      const res = await invoke<{ generation: Generation }>(sb, "build-offer", { offer_id: o.offerId, model: o.model, instrucoes: o.instrucoes });
      return res.generation;
    },

    // ---------------------------------------------------------------- F5
    async listExperiments(offerId) {
      const rows = must(await sb.from("experiments").select("*").eq("offer_id", offerId).order("created_at", { ascending: false })) as Experiment[];
      return rows.map((e) => ({ ...e, orcamento: e.orcamento == null ? null : Number(e.orcamento) }));
    },
    async createExperiment(e) {
      return must(await sb.from("experiments").insert({ ...e, user_id: await uid() }).select().single()) as Experiment;
    },
    async updateExperiment(id, patch) {
      must(await sb.from("experiments").update(patch).eq("id", id));
    },
    async listExperimentMetrics(experimentId) {
      const rows = must(await sb.from("experiment_metrics").select("*").eq("experiment_id", experimentId).order("data")) as ExperimentMetric[];
      return rows.map((r) => ({ ...r, gasto: Number(r.gasto), receita: Number(r.receita) }));
    },
    async uploadExperimentMetrics(experimentId, rows) {
      const me = await uid();
      const fontes = [...new Set(rows.map((r) => r.fonte))];
      const existing = must(await sb.from("experiment_metrics").select("fonte, data, anuncio").eq("experiment_id", experimentId).in("fonte", fontes)) as { fonte: string; data: string; anuncio: string }[];
      const keys = new Set(existing.map((r) => `${r.fonte}|${r.data}|${r.anuncio}`));
      for (let i = 0; i < rows.length; i += 500) {
        must(await sb.from("experiment_metrics").upsert(
          rows.slice(i, i + 500).map((r) => ({ ...r, experiment_id: experimentId, user_id: me })),
          { onConflict: "experiment_id,fonte,data,anuncio" },
        ));
      }
      const replaced = rows.filter((r) => keys.has(`${r.fonte}|${r.data}|${r.anuncio}`)).length;
      return { inserted: rows.length - replaced, replaced };
    },
    async listDecisions(offerId) {
      return must(await sb.from("decisions").select("*").eq("offer_id", offerId).order("created_at", { ascending: false })) as OfferDecision[];
    },
    async createDecision(d) {
      return must(await sb.from("decisions").insert({ ...d, user_id: await uid(), origem: "cliente" }).select().single()) as OfferDecision;
    },
    async advise(o) {
      return invoke<{ decision: OfferDecision; metrics: Metrics }>(sb, "advise", { offer_id: o.offerId, experiment_id: o.experimentId, model: o.model });
    },

    // ---------------------------------------------------------------- F6
    async getPostmortem(offerId) {
      return (must(await sb.from("postmortems").select("*").eq("offer_id", offerId).maybeSingle()) as Postmortem | null) ?? null;
    },
    async savePostmortem(p) {
      const existing = must(await sb.from("postmortems").select("id").eq("offer_id", p.offer_id).maybeSingle()) as { id: string } | null;
      if (existing) {
        return must(await sb.from("postmortems").update({ resumo: p.resumo, funcionou: p.funcionou, falhou: p.falhou, licoes: p.licoes, updated_at: new Date().toISOString() })
          .eq("id", existing.id).select().single()) as Postmortem;
      }
      return must(await sb.from("postmortems").insert({ ...p, user_id: await uid() }).select().single()) as Postmortem;
    },
    async listPatterns() {
      return must(await sb.from("patterns").select("*").order("created_at", { ascending: false })) as Pattern[];
    },
    async createPattern(p) {
      const { global, ...rest } = p;
      return must(await sb.from("patterns").insert({ ...rest, user_id: global ? null : await uid() }).select().single()) as Pattern;
    },
    async updatePattern(id, patch) {
      must(await sb.from("patterns").update(patch).eq("id", id));
    },
    async openBillingPortal(returnUrl) {
      const res = await invoke<{ url: string }>(sb, "stripe-portal", { return_url: returnUrl });
      return res.url;
    },
    async startCheckout(o) {
      return invoke<{ url: string }>(sb, "checkout", { action: "create", ...o });
    },
    async checkoutSession(sessionId) {
      return invoke(sb, "checkout", { action: "session", session_id: sessionId });
    },
    async upgradeToPro(sessionId) {
      await invoke(sb, "checkout", { action: "upgrade", session_id: sessionId ?? null });
    },
    async buyDownsellCredits(sessionId) {
      return invoke<{ credits: number }>(sb, "checkout", { action: "downsell", session_id: sessionId ?? null });
    },
    async trackEvent(name, props = {}) {
      const { data } = await sb.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) return;
      await sb.from("events").insert({ user_id: uid, name, props });
    },
    async cancelSubscription(reason) {
      return invoke<{ access_until: string | null }>(sb, "cancel-subscription", { reason: reason ?? null });
    },
  };
  return withSignedStorage(backend, sb, url);
}
