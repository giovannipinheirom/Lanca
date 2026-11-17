// Modo demonstração: tudo fica no navegador (localStorage), sem servidor.
// Serve para navegar e testar o painel antes de conectar o Supabase.
// Repete as regras da migração SQL (acesso, créditos, primeiro usuário admin).
import type { Backend, SessionUser } from "./types";
import type { LandingContent } from "../landing";
import {
  GenerationError,
  type AccessStatus, type ApiKeyInfo, type Branding, type CreditPack, type Generation, type LedgerEntry, type PaymentEvent, type PaymentProduct,
  type Carousel, type Influencer, type Page, type Plan, type Profile, type Template, type Tool, type ToolAccess, type ToolId, type Training,
} from "../types";
import { seedBranding, seedCreditPacks, seedPlans, seedTools, upgradeFactoryBranding } from "./seed";
import { PRICING } from "../pricing";
import {
  demoTemplatePoster, mockAngles, mockAssistantReply, mockCarouselScript, mockCopies, mockCopyResult, mockDna, renderMockCreative, renderMockImage,
  renderMockPhoto, renderMockThumb,
} from "./demoArt";
import { COPY_TYPES, COPYWRITERS } from "../../tools/copies/options";
import type {
  Experiment, ExperimentMetric, Hypothesis, KnowledgeDoc, MethodAction, MethodActionId, Offer, OfferDecision, OfferEvent, Pattern, Postmortem,
} from "../types";
import { METHOD_ACTIONS } from "../types";
import { computeMetrics, factLines, metricsByAd } from "../economics";
import { mockAdvice, mockAnalysis, mockBuild, seedKnowledge } from "./demoMethod";
import type { OfferPhase } from "../offerMethod";
import { computeRadarOffers, offerKey, parseRadarCsv, type MiningRun, type RadarSnapshot, type RadarWatch } from "../radar";

interface DemoDb {
  accounts: { id: string; email: string; pwHash: string }[];
  profiles: Profile[];
  userTools: { user_id: string; tool_id: ToolId; source: "admin" | "purchase" }[];
  ledger: LedgerEntry[];
  generations: Generation[];
  apiKeys: (ApiKeyInfo & { user_id: string })[];
  branding: Branding;
  tools: Tool[];
  plans: Plan[];
  creditPacks: CreditPack[];
  landing: Partial<LandingContent>;
  trainings: Training[];
  paymentProducts: PaymentProduct[];
  paymentEvents: PaymentEvent[];
  templates: Template[];
  favorites: { user_id: string; template_id: string }[];
  pages: Page[];
  carousels: Carousel[];
  influencers: Influencer[];
  miningRuns: MiningRun[];
  snapshots: RadarSnapshot[];
  radarWatch?: (RadarWatch & { user_id: string })[]; // Minha lista (0031)
  offers: Offer[];
  offerEvents: OfferEvent[];
  actions: MethodAction[];
  hypotheses: Hypothesis[];
  knowledge: KnowledgeDoc[];
  experiments: Experiment[];
  metrics: ExperimentMetric[];
  decisions: OfferDecision[];
  postmortems: Postmortem[];
  patterns: Pattern[];
  seedVersion?: number;
  radarSeeded?: boolean; // 16/11/2026: o radar da demonstração começa com o histórico real das minerações
  events?: { user_id: string; name: string; props: Record<string, unknown>; created_at: string }[]; // medição (0028)
}

// Template usado para simular a criação de página no modo demonstração (por estilo)
const DEMO_PAGE_BY_STYLE: Record<string, string> = {
  escuro: "criativos", claro: "jardinagem", premium: "financas", vibrante: "instamastery", minimalista: "violao",
};
const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const DEMO_TEMPLATES = ["Cartas", "Roubo ao Cofre", "Foi Pego", "Grafit Neon", "Prisão", "Cinema", "Ataque do Gato", "Bastidores"];

// Estilos de exemplo do Fotos Pro (nomes vistos no vídeo de referência)
const DEMO_PHOTO_STYLES: [string, string, string][] = [
  ["Retrato corporativo", "Profissional", "Ótimo para advogados, médicos, consultores e perfis de LinkedIn"],
  ["Empresário Brilhante", "Profissional", "Fundo escuro elegante, terno e luz de estúdio"],
  ["Corporativo Espontâneo", "Profissional", "Ar natural de quem está no meio de uma reunião"],
  ["Retrato Editorial Intimista", "Profissional", "Biblioteca clássica, luz quente e clima de revista"],
  ["Lifestyle Urbano", "Lifestyle", "Rua da cidade, roupa casual e luz do fim de tarde"],
  ["Moda Editorial", "Moda", "Look de passarela com luz dramática"],
  ["Anos 80", "Criativo", "Estética retrô com cores neon e granulado de filme"],
  ["Fitness Studio", "Fitness", "Academia moderna, roupa esportiva e energia"],
  ["Palestrante no Palco", "Evento", "Palco com luzes e plateia desfocada ao fundo"],
];

const photoSeeds = (): Template[] => DEMO_PHOTO_STYLES.map(([name, category, description], i) => ({
  id: `demo-fotos-${i}`, tool_id: "fotos", name, category, description, image_url: demoTemplatePoster(name, i + 3),
  prompt: "", uses: 0, likes: 0, sort: i, active: true, created_at: new Date(Date.now() - i * 86400000).toISOString(),
}));

const GEN_ERRORS: Record<string, string> = {
  TOOL_LOCKED: "Você não tem acesso a esta ferramenta. Libere o acesso para continuar.",
  NO_CREDITS: "Seus créditos acabaram. Recarregue ou mude de plano para continuar.",
  USER_BLOCKED: "Sua conta está bloqueada.",
  MISSING_USER_KEY: "Seu plano usa sua própria chave de API. Cadastre a chave em Configurações > Chaves de API.",
  EDIT_NEEDS_ACCESS: "A edição com IA faz parte do acesso completo às Páginas. Libere a ferramenta para editar com IA (a edição manual continua liberada).",
};

const DB_KEY = "hubia-demo-db-v1";
const SESSION_KEY = "hubia-demo-session";

function freshDb(): DemoDb {
  return {
    accounts: [], profiles: [], userTools: [], ledger: [], generations: [], apiKeys: [],
    branding: seedBranding, tools: seedTools, plans: seedPlans, creditPacks: seedCreditPacks, landing: {}, trainings: [], paymentProducts: [], paymentEvents: [], miningRuns: [], snapshots: [], offers: [], offerEvents: [],
    actions: seedActions(), hypotheses: [], knowledge: seedKnowledge(), experiments: [], metrics: [], decisions: [], postmortems: [], patterns: [],
    templates: [
      ...DEMO_TEMPLATES.map((name, i) => ({
        id: `demo-${i}`, tool_id: "criativos" as const, name, category: "anúncio", description: "", image_url: demoTemplatePoster(name, i),
        prompt: "", uses: 0, likes: 0, sort: i, active: true,
      })),
      ...photoSeeds(),
    ],
    favorites: [],
    pages: [],
    carousels: [],
    influencers: [],
    seedVersion: 18,
  };
}

function seedActions(): MethodAction[] {
  return [
    { id: "analise", name: "Análise da oferta", description: "Desmonta a oferta de referência: mecanismo, avatar, dor, funil e preço", enabled: true, credit_cost: 1, sort: 101 },
    { id: "modelagem", name: "Modelagem da oferta", description: "Monta a oferta própria: promessa, mecanismo, bônus, bump, upsell, preço e ângulos", enabled: true, credit_cost: 1, sort: 102 },
    { id: "consultor", name: "Consultor", description: "Continuar, matar ou escalar, com motivo, ação, confiança e \"por que NÃO escalar?\"", enabled: true, credit_cost: 1, sort: 103 },
  ];
}

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return freshDb();
    const saved = JSON.parse(raw) as Partial<DemoDb>;
    const db: DemoDb = { ...freshDb(), ...saved };
    // Dados salvos antes da Fase 3: completa os campos novos e os estilos do Fotos Pro
    if ((saved.seedVersion ?? 0) < 3) {
      db.templates = [
        ...db.templates.map((t) => ({ ...t, description: t.description ?? "", likes: db.favorites.filter((f) => f.template_id === t.id).length })),
        ...photoSeeds().filter((s) => !db.templates.some((t) => t.id === s.id)),
      ];
      db.tools = db.tools.map((t) => (t.id === "fotos" ? { ...t, description: "Fotos profissionais mantendo sua identidade" } : t));
      db.seedVersion = 3;
    }
    // Fase 8: Slides deixou de ser "Em breve"
    if ((db.seedVersion ?? 0) < 4) {
      db.tools = db.tools.map((t) => (t.id === "slides" ? { ...t, coming_soon: false } : t));
      db.seedVersion = 4;
    }
    // Preços e créditos de 23/10/2026 (migração 0008)
    if ((db.seedVersion ?? 0) < 5) {
      db.tools = db.tools.map((t) => {
        const s = seedTools.find((x) => x.id === t.id);
        return s ? { ...t, credit_cost: s.credit_cost, free_trials: s.free_trials, coming_soon: false } : t;
      });
      db.plans = db.plans.map((p) => {
        const s = seedPlans.find((x) => x.id === p.id);
        return s ? { ...p, price_cents: s.price_cents, byok: s.byok, initial_credits: s.initial_credits, monthly_credits: s.monthly_credits, description: s.description } : p;
      });
      db.seedVersion = 5;
    }
    // Funil por ferramenta (migração 0009): créditos inclusos, texto de venda e preço de entrada
    if ((db.seedVersion ?? 0) < 6) {
      db.tools = db.tools.map((t) => {
        const s = seedTools.find((x) => x.id === t.id);
        if (!s) return t;
        const factoryPrice = t.price_cents == null || t.price_cents === 9700 || t.price_cents === 4700;
        return { ...t, included_credits: s.included_credits, recurring: true, pitch: s.pitch, price_cents: factoryPrice ? s.price_cents : t.price_cents };
      });
      db.seedVersion = 6;
    }
    // 1 crédito por uso, R$ 29, plano Teste e recargas divididas por 5 (migração 0011)
    if ((db.seedVersion ?? 0) < 7) {
      const oldCost: Record<string, number> = { criativos: 5, thumbnails: 5, fotos: 5, influencer: 5, copies: 2, paginas: 8, carrosseis: 2, slides: 3, videos: 60 };
      db.tools = db.tools.map((t) => ({
        ...t,
        extra_credit_cost: t.extra_credit_cost ?? 1,
        credit_cost: t.credit_cost === oldCost[t.id] ? 1 : t.credit_cost,
        price_cents: t.price_cents === 2700 || t.price_cents === 4700 ? 2900 : t.price_cents,
        included_credits: t.included_credits === 100 || t.included_credits === 200 ? 20 : t.included_credits,
      }));
      db.plans = db.plans.map((p) => {
        const s = seedPlans.find((x) => x.id === p.id);
        if (p.id === "free") return { ...p, name: s!.name, description: s!.description };
        if (s && (p.monthly_credits === 150 || p.monthly_credits === 500)) return { ...p, initial_credits: s.initial_credits, monthly_credits: s.monthly_credits, description: s.description };
        return p;
      });
      const packCredits: Record<number, number> = { 100: 20, 300: 60, 1000: 200 };
      db.creditPacks = db.creditPacks.map((c) => (packCredits[c.credits] ? { ...c, credits: packCredits[c.credits] } : c));
      db.seedVersion = 7;
    }
    // Nome novo da plataforma (migração 0012)
    if ((db.seedVersion ?? 0) < 8) {
      if (db.branding.app_name === "Hub IA") db.branding = { ...db.branding, app_name: seedBranding.app_name };
      db.seedVersion = 8;
    }
    // Vídeo passa a custar 8 créditos (migração 0013), só se ainda estiver no padrão de fábrica
    if ((db.seedVersion ?? 0) < 9) {
      db.tools = db.tools.map((t) => (t.id === "videos" && t.credit_cost === 1 ? { ...t, credit_cost: 8 } : t));
      db.seedVersion = 9;
    }
    // Identidade nova do Lança (migração 0014): só troca o que ainda está no padrão de fábrica
    if ((db.seedVersion ?? 0) < 10) {
      const b = db.branding;
      db.branding = {
        ...b,
        primary_color: b.primary_color.toLowerCase() === "#3b5bfd" ? seedBranding.primary_color : b.primary_color,
        accent_color: b.accent_color.toLowerCase() === "#7c3aed" ? seedBranding.accent_color : b.accent_color,
        font_display: b.font_display === "Sora" ? seedBranding.font_display : b.font_display,
        tagline: b.tagline === "Seu hub de geração com IA" ? seedBranding.tagline : b.tagline,
      };
      db.seedVersion = 10;
    }
    // Radar (migração 0015): plano Pro e a marca "radar" nos planos
    if ((db.seedVersion ?? 0) < 11) {
      db.plans = db.plans.map((p) => ({ ...p, radar: p.radar ?? false }));
      if (!db.plans.some((p) => p.id === "pro")) db.plans.push(seedPlans.find((p) => p.id === "pro")!);
      db.seedVersion = 11;
    }
    // F3 a F6 (migrações 0017 a 0020): ações de IA, base de conhecimento e o fluxo da oferta nos planos
    if ((db.seedVersion ?? 0) < 12) {
      db.offers = db.offers.map((o) => ({ ...o, prelaunch: o.prelaunch ?? {} }));
      db.plans = db.plans.map((p) => {
        const extra = p.id === "basico" ? ["analise", "modelagem"] : p.id === "premium" || p.id === "pro" ? ["analise", "modelagem", "consultor"] : [];
        return { ...p, tools: [...new Set([...p.tools, ...extra])] as Plan["tools"] };
      });
      db.seedVersion = 12;
    }
    // Editor de Vídeo (migração 0022): a ferramenta nova e o acesso nos planos pagos
    if ((db.seedVersion ?? 0) < 13) {
      const editor = seedTools.find((t) => t.id === "editor")!;
      if (!db.tools.some((t) => t.id === "editor")) db.tools.push(editor);
      db.plans = db.plans.map((p) => (p.id !== "free" && p.tools.includes("criativos") && !p.tools.includes("editor") ? { ...p, tools: [...p.tools, "editor"] as Plan["tools"] } : p));
      db.seedVersion = 13;
    }
    // 14: marca de fábrica no padrão Apple (mesma regra da migração 0023: só o que ainda estava no padrão antigo)
    if ((db.seedVersion ?? 0) < 14) {
      db.branding = upgradeFactoryBranding(db.branding);
      db.seedVersion = 14;
    }
    // 15: radar no plano principal (mesma regra da migração 0024)
    if ((db.seedVersion ?? 0) < 15) {
      const seedOf = (id: string) => seedPlans.find((p) => p.id === id)!;
      db.plans = db.plans.map((p) => {
        if (p.id === "premium") return { ...p, radar: true, description: p.description === "100 créditos por mês em todas as ferramentas (1 crédito por uso de IA)" ? seedOf("premium").description : p.description };
        if (p.id === "pro" && p.description === "300 créditos por mês, as 9 ferramentas e o radar de ofertas inteiro, atualizado 2x por semana") return { ...p, description: seedOf("pro").description };
        return p;
      });
      db.seedVersion = 15;
    }
    // 16: radar também no Básico (mesma regra da migração 0025)
    if ((db.seedVersion ?? 0) < 16) {
      db.plans = db.plans.map((p) => (p.id === "basico"
        ? { ...p, radar: true, description: p.description === "30 créditos por mês para usar em todas as ferramentas (1 crédito por uso de IA)" ? seedPlans.find((x) => x.id === "basico")!.description : p.description }
        : p));
      db.seedVersion = 16;
    }
    // 17: Entrada "Lança Radar" (mesma regra da migração 0026)
    if ((db.seedVersion ?? 0) < 17) {
      const radar = seedPlans.find((x) => x.id === "radar")!;
      if (!db.plans.some((x) => x.id === "radar")) db.plans.push({ ...radar });
      const pro = seedPlans.find((x) => x.id === "pro")!;
      db.plans = db.plans.map((x) => {
        if (x.id === "basico" || x.id === "premium") return { ...x, active: false, highlight: false };
        if (x.id === "pro") return { ...x, name: x.name === "Pro" ? pro.name : x.name, description: x.description.startsWith("300 créditos por mês") ? pro.description : x.description, highlight: false, sort: 2 };
        return x;
      });
      db.tools = db.tools.map((t) => (t.id === "videos" && t.free_trials === 0 ? { ...t, free_trials: 1 } : t));
      if (!db.creditPacks.some((c) => c.credits === 20 && c.price_cents === 2700)) db.creditPacks.unshift(seedCreditPacks[0]);
      db.seedVersion = 17;
    }
    // 18: Editor de Vídeo liberado no Lança Radar (0029)
    if ((db.seedVersion ?? 0) < 18) {
      db.plans = db.plans.map((x) => (x.id === "radar" && !x.tools.includes("editor") ? { ...x, tools: [...x.tools, "editor"] as Plan["tools"] } : x));
      db.seedVersion = 18;
    }
    return db;
  } catch {
    return freshDb();
  }
}

function save(db: DemoDb) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch (e) {
    // Sem armazenamento (aba privada) ou espaço cheio: os dados valem só nesta visita
    console.warn("Modo demonstração: não foi possível salvar no navegador", e);
  }
}

async function hash(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function downscaleToDataUrl(file: File, maxSide: number) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Não foi possível ler a imagem"));
      i.src = url;
    });
    const s = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * s);
    canvas.height = Math.round(img.height * s);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const delay = () => new Promise((r) => setTimeout(r, 120));
const now = () => new Date().toISOString();

// Mensagens das regras de oferta (as mesmas exceções de move_offer_phase no SQL)
const OFFER_ERRORS: Record<string, string> = {
  OFFER_NOT_FOUND: "Oferta não encontrada.",
  OFFER_ARCHIVED: "Esta oferta está arquivada. Desarquive para mudar de fase.",
  SAME_PHASE: "A oferta já está nesta fase.",
  BAD_PHASE: "Fase inválida.",
};
const offerError = (msg: string) => new Error(Object.entries(OFFER_ERRORS).find(([k]) => msg.includes(k))?.[1] ?? msg);

let ledgerSeq = Date.now();

export function toolAccessFor(db: DemoDb, userId: string, toolId: ToolId): { status: AccessStatus; trials_left: number } {
  const t = db.tools.find((x) => x.id === toolId);
  const p = db.profiles.find((x) => x.id === userId);
  if (!t || !p || !t.enabled || t.coming_soon) return { status: "disabled", trials_left: 0 };
  if (p.role === "admin") return { status: "full", trials_left: 0 };
  const plan = db.plans.find((x) => x.id === p.plan_id);
  if (plan?.tools.includes(toolId) || db.userTools.some((u) => u.user_id === userId && u.tool_id === toolId)) {
    return { status: "full", trials_left: 0 };
  }
  const used = db.generations.filter((g) => g.user_id === userId && g.tool_id === toolId && g.mode === "trial").length;
  if (used < t.free_trials) return { status: "trial", trials_left: t.free_trials - used };
  // Lança Radar (0026): depois do uso grátis, créditos avulsos liberam a ferramenta
  if (plan?.credits_unlock && t.credit_cost > 0 && p.credits >= t.credit_cost) return { status: "full", trials_left: 0 };
  return { status: "locked", trials_left: 0 };
}

export function createLocalBackend(): Backend {
  const db = load();
  const listeners = new Set<(u: SessionUser | null) => void>();

  const commit = () => save(db);
  const sessionUser = (): SessionUser | null => {
    let id: string | null = null;
    try { id = localStorage.getItem(SESSION_KEY); } catch { /* sem armazenamento */ }
    const acc = db.accounts.find((a) => a.id === id);
    return acc ? { id: acc.id, email: acc.email } : null;
  };
  const setSession = (id: string | null) => {
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch { /* sem armazenamento */ }
    listeners.forEach((cb) => cb(sessionUser()));
  };
  const me = () => {
    const u = sessionUser();
    if (!u) throw new Error("Sessão expirada");
    const p = db.profiles.find((x) => x.id === u.id);
    if (!p) throw new Error("Perfil não encontrado");
    return p;
  };
  const requireAdmin = () => {
    if (me().role !== "admin") throw new Error("Acesso restrito ao administrador");
  };
  const hasRadar = () => {
    const p = me();
    return p.role === "admin" || (p.status === "active" && !!db.plans.find((x) => x.id === p.plan_id)?.radar);
  };
  // O radar da demonstração começa com o histórico real (mega relatório de 16/11/2026, 5 leituras), carregado sob
  // demanda num pedaço separado. Só entra se ninguém subiu mineração nesta demonstração.
  const seedRadar = async () => {
    if (db.radarSeeded) return;
    if (!db.snapshots.length) {
      const { default: text } = await import("../../../docs/exemplos/radar-historico-2026-11-16.csv?raw");
      if (db.snapshots.length) return;
      const { rows } = parseRadarCsv(text, new Date("2026-11-16T23:59:59"));
      db.snapshots = rows.map((r) => ({ ...r, offer_key: offerKey(r.page_id, r.oferta) }));
      db.miningRuns.unshift({ id: crypto.randomUUID(), file_name: "radar-historico-2026-11-16.csv", notes: "Histórico real das minerações de 08/10 a 16/11/2026", rows_count: rows.length, min_date: rows[0]?.data ?? null, max_date: rows[rows.length - 1]?.data ?? null, created_at: now() });
    }
    db.radarSeeded = true;
    commit();
  };
  const addLedger = (user_id: string, delta: number, reason: string) => {
    db.ledger.unshift({ id: ++ledgerSeq, user_id, delta, reason, created_at: now() });
  };

  // Mesma regra de start_generation (SQL): acesso, gerações grátis, créditos e BYOK
  // costOverride = p_cost do SQL (ex.: imagem de carrossel cobra como um criativo)
  function chargeFor(toolId: ToolId, model: string, costOverride?: number) {
    const p = me();
    const acc = toolAccessFor(db, p.id, toolId);
    const fail = (code: string) => { throw new GenerationError(GEN_ERRORS[code], code); };
    if (acc.status === "locked" || acc.status === "disabled") fail("TOOL_LOCKED");
    if (p.status === "blocked") fail("USER_BLOCKED");
    const plan = db.plans.find((x) => x.id === p.plan_id);
    const tool = db.tools.find((x) => x.id === toolId)!;
    const mode: Generation["mode"] = p.role === "admin" ? "admin" : acc.status === "trial" ? "trial" : plan?.tools.includes(toolId) ? "plan" : "tool";
    if (plan?.byok && !db.apiKeys.some((k) => k.user_id === p.id && k.provider === (model.startsWith("gpt") ? "openai" : "google"))) {
      fail("MISSING_USER_KEY");
    }
    let cost = 0;
    if ((mode === "plan" || mode === "tool") && !plan?.byok) {
      cost = costOverride ?? tool.credit_cost;
      if (p.credits < cost) fail("NO_CREDITS");
    }
    return {
      p, mode,
      // Só desconta depois que a geração deu certo (no servidor real, falha = estorno)
      pay: () => {
        if (!cost) return 0;
        p.credits -= cost;
        addLedger(p.id, -cost, `Geração: ${tool.name}`);
        return cost;
      },
    };
  }

  // Mesma regra de charge_tool_credits (SQL): edição com IA das Páginas e Legenda IA dos Carrosséis
  function chargeEdit(model: string, toolId: ToolId = "paginas") {
    const price = db.tools.find((t) => t.id === toolId)?.extra_credit_cost ?? 1;
    const p = me();
    const acc = toolAccessFor(db, p.id, toolId);
    const fail = (code: string) => {
      const msg = code === "EDIT_NEEDS_ACCESS" && toolId === "carrosseis" ? "A Legenda IA avulsa faz parte do acesso completo aos Carrosséis. A legenda que vem com o roteiro continua disponível." : GEN_ERRORS[code];
      throw new GenerationError(msg, code);
    };
    if (acc.status === "locked" || acc.status === "disabled") fail("TOOL_LOCKED");
    if (p.status === "blocked") fail("USER_BLOCKED");
    if (p.role === "admin") return;
    if (acc.status === "trial") fail("EDIT_NEEDS_ACCESS");
    const plan = db.plans.find((x) => x.id === p.plan_id);
    if (plan?.byok) {
      if (!db.apiKeys.some((k) => k.user_id === p.id && k.provider === (model.startsWith("gpt") ? "openai" : "google"))) fail("MISSING_USER_KEY");
      return;
    }
    if (p.credits < price) fail("NO_CREDITS");
    p.credits -= price;
    addLedger(p.id, -price, toolId === "carrosseis" ? "Legenda IA: Carrosséis" : "Edição com IA: Páginas");
  }

  function chargeAction(id: MethodActionId, title: string): Generation {
    const p = me();
    const a = db.actions.find((x) => x.id === id);
    const plan = db.plans.find((x) => x.id === p.plan_id);
    const fail = (code: string) => { throw new GenerationError(GEN_ERRORS[code], code); };
    if (!a || !a.enabled) fail("TOOL_LOCKED");
    if (p.status === "blocked") fail("USER_BLOCKED");
    const included = p.role === "admin" || (plan?.tools as string[] | undefined)?.includes(id);
    if (!included) fail("TOOL_LOCKED");
    const mode: Generation["mode"] = p.role === "admin" ? "admin" : "plan";
    let cost = 0;
    if (mode === "plan" && !plan?.byok) {
      cost = a!.credit_cost;
      if (p.credits < cost) fail("NO_CREDITS");
      p.credits -= cost;
      addLedger(p.id, -cost, `Geração: ${a!.name}`);
    }
    return {
      id: crypto.randomUUID(), user_id: p.id, tool_id: id as unknown as ToolId, title: title.slice(0, 120), kind: "text",
      file_url: null, thumb_url: null, mode, credits_spent: cost, saved: false, hidden: false, created_at: now(), content: {},
    };
  }
  const myOffer = (id: string) => {
    const o = db.offers.find((x) => x.id === id && x.user_id === me().id);
    if (!o) throw offerError("OFFER_NOT_FOUND");
    return o;
  };
  const myExperiment = (id: string) => {
    const e = db.experiments.find((x) => x.id === id && x.user_id === me().id);
    if (!e) throw new Error("Teste não encontrado");
    return e;
  };

  const myPage = (id: string) => {
    const pg = db.pages.find((x) => x.id === id && x.user_id === me().id);
    if (!pg) throw new Error("Página não encontrada");
    return pg;
  };

  async function simulateGeneration(
    toolId: ToolId,
    model: string,
    title: string,
    templateId: string | null,
    render: () => Promise<string>,
    content?: Record<string, unknown>,
    costOverride?: number,
  ): Promise<Generation> {
    await new Promise((r) => setTimeout(r, 900));
    const { p, mode, pay } = chargeFor(toolId, model, costOverride);
    const url = await render();
    const cost = pay();
    if (templateId) {
      const t = db.templates.find((x) => x.id === templateId);
      if (t) t.uses += 1;
    }
    const g: Generation = {
      id: crypto.randomUUID(), user_id: p.id, tool_id: toolId, title: title.slice(0, 120),
      kind: "image", file_url: url || null, thumb_url: url || null, mode, credits_spent: cost,
      saved: false, hidden: false, created_at: now(),
      content: { ...content, model, prompt: "(modo demonstração: sem prompt de IA)" },
    };
    db.generations.push(g);
    commit();
    return { ...g };
  }

  return {
    mode: "demo",

    async getSessionUser() {
      return sessionUser();
    },
    onAuthChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async signIn(email, password) {
      await delay();
      const acc = db.accounts.find((a) => a.email === email.trim().toLowerCase());
      if (!acc || acc.pwHash !== (await hash(password))) throw new Error("E-mail ou senha incorretos");
      if (db.profiles.find((p) => p.id === acc.id)?.status === "blocked") throw new Error("Conta bloqueada. Fale com o suporte.");
      setSession(acc.id);
    },
    async signUp(fullName, email, password, origin) {
      await delay();
      const mail = email.trim().toLowerCase();
      if (db.accounts.some((a) => a.email === mail)) throw new Error("Já existe uma conta com este e-mail");
      if (password.length < 6) throw new Error("A senha precisa ter pelo menos 6 caracteres");
      const id = crypto.randomUUID();
      const free = db.plans.find((p) => p.id === "free");
      db.accounts.push({ id, email: mail, pwHash: await hash(password) });
      db.profiles.push({
        id, email: mail, full_name: fullName.trim() || mail.split("@")[0], avatar_url: null,
        role: db.profiles.length === 0 ? "admin" : "user", status: "active",
        plan_id: "free", credits: free?.initial_credits ?? 0, created_at: now(),
        heard_from: origin?.heard_from ?? null, attribution: origin?.attribution ?? {},
      });
      if (free?.initial_credits) addLedger(id, free.initial_credits, "Créditos iniciais");
      commit();
      setSession(id);
    },
    async resetPassword() {
      await delay();
      throw new Error("No modo demonstração não há envio de e-mail. Crie outra conta para testar.");
    },
    async signOut() {
      setSession(null);
    },

    async getMyProfile() {
      return { ...me() };
    },
    async updateMyProfile(patch) {
      Object.assign(me(), patch);
      commit();
    },
    async getMyAccess(): Promise<ToolAccess[]> {
      const id = me().id;
      const p = me();
      const plan = db.plans.find((x) => x.id === p.plan_id);
      // Ações de IA do método: só pelo plano (sem teste grátis), como no SQL
      const actions = db.actions.map((a) => ({
        tool_id: a.id as unknown as ToolId, trials_left: 0,
        status: (!a.enabled ? "disabled" : p.role === "admin" || (plan?.tools as string[] | undefined)?.includes(a.id) ? "full" : "locked") as AccessStatus,
      }));
      return [...db.tools.map((t) => ({ tool_id: t.id, ...toolAccessFor(db, id, t.id) })), ...actions];
    },
    async listMyLedger() {
      const id = me().id;
      return db.ledger.filter((l) => l.user_id === id);
    },
    async availableProviders() {
      // Demonstração simula os dois provedores
      return ["google", "openai"];
    },
    async listMyKeys() {
      const id = me().id;
      return db.apiKeys.filter((k) => k.user_id === id).map(({ provider, last4, created_at }) => ({ provider, last4, created_at }));
    },
    async saveKey(provider, key) {
      await delay();
      const k = key.trim();
      if (k.length < 20) throw new Error("Chave muito curta");
      const id = me().id;
      // No modo demonstração a chave não é validada nem guardada; fica só o final
      db.apiKeys = db.apiKeys.filter((x) => !(x.user_id === id && x.provider === provider));
      db.apiKeys.push({ user_id: id, provider, last4: k.slice(-4), created_at: now() });
      commit();
    },
    async deleteKey(provider) {
      const id = me().id;
      db.apiKeys = db.apiKeys.filter((x) => !(x.user_id === id && x.provider === provider));
      commit();
    },

    async listMyGenerations(opts = {}) {
      const id = me().id;
      let list = db.generations.filter((g) => g.user_id === id && !g.hidden && (opts.offerId ? g.offer_id === opts.offerId : !METHOD_ACTIONS.includes(g.tool_id as MethodActionId)));
      if (opts.tool) list = list.filter((g) => g.tool_id === opts.tool);
      if (opts.savedOnly) list = list.filter((g) => g.saved);
      list.sort((a, b) => b.created_at.localeCompare(a.created_at));
      return opts.limit ? list.slice(0, opts.limit) : list;
    },
    async updateGeneration(genId, patch) {
      const g = db.generations.find((x) => x.id === genId && x.user_id === me().id);
      if (g) Object.assign(g, patch);
      commit();
    },

    async generateCreative(req) {
      const editOf = req.mode === "edit" ? req.reference_url ?? undefined : undefined;
      return simulateGeneration("criativos", req.model, req.mode === "edit" ? "Criativo editado" : req.headline, req.template_id, () => renderMockCreative(req, editOf));
    },
    async generateImage(req) {
      if (req.tool === "thumbnails") {
        if (!req.title.trim()) throw new Error("Escreva o título principal");
        return simulateGeneration("thumbnails", req.model, req.title, null, () => renderMockThumb(req), { title: req.title });
      }
      if (!req.people.length) throw new Error("Envie pelo menos uma foto sua");
      const style = db.templates.find((t) => t.id === req.template_id)?.name;
      return simulateGeneration("fotos", req.model, req.title, req.variation === 0 ? req.template_id : null, () => renderMockPhoto(req, style));
    },
    async analyzeThumbnail(opts) {
      await new Promise((r) => setTimeout(r, 1500));
      const acc = toolAccessFor(db, me().id, "thumbnails");
      if (acc.status === "locked" || acc.status === "disabled") throw new GenerationError(GEN_ERRORS.TOOL_LOCKED, "TOOL_LOCKED");
      if (!opts.reference && !opts.reference_url) throw new Error("Envie a thumbnail ou cole o link do vídeo");
      return mockDna();
    },
    async youtubeSearch() {
      await delay();
      throw new Error("A busca do YouTube não funciona no modo demonstração. Cole o link do vídeo na aba Clonar capa.");
    },
    async copyAngles({ brief, exclude = [] }) {
      await new Promise((r) => setTimeout(r, 1500));
      const acc = toolAccessFor(db, me().id, "copies");
      if (acc.status === "locked" || acc.status === "disabled") throw new GenerationError(GEN_ERRORS.TOOL_LOCKED, "TOOL_LOCKED");
      if (!brief.product || !brief.avatar || !brief.pain || !brief.promise) throw new Error("Preencha produto, avatar, dor e resultado prometido no briefing.");
      return mockAngles(brief, Math.ceil(exclude.length / 4));
    },
    async writeCopy(opts) {
      const { brief, model, angle, previous } = opts;
      await new Promise((r) => setTimeout(r, 1500));
      // Com oferta ativa, o envoltório manda offer_id: registra de onde veio o texto, como o servidor
      const offerId = (opts as { offer_id?: string }).offer_id;
      const offer = offerId ? db.offers.find((o) => o.id === offerId && o.user_id === me().id) : undefined;
      const { p, mode, pay } = chargeFor("copies", model);
      const writer = COPYWRITERS.find((c) => c.id === brief.copywriter)?.name ?? "Alex Hormozi";
      const typeLabel = COPY_TYPES.find((t) => t.id === brief.type)?.label ?? "Anúncio pago";
      const result = mockCopyResult(brief, angle, writer, typeLabel, previous?.feedback);
      const g: Generation = {
        id: crypto.randomUUID(), user_id: p.id, tool_id: "copies", title: result.title.slice(0, 120),
        kind: "text", file_url: null, thumb_url: null, mode, credits_spent: pay(),
        saved: false, hidden: false, created_at: now(),
        content: { ...result, brief, angle, copywriter: writer, type_label: typeLabel, feedback: previous?.feedback ?? null, model, ...(offer ? { origem: { oferta: offer.nome, voz: !!String(offer.dna?.voz ?? "").trim() } } : {}) },
      };
      db.generations.push(g);
      commit();
      return { ...g };
    },
    async assistantChat({ messages }) {
      await new Promise((r) => setTimeout(r, 900));
      if (toolAccessFor(db, me().id, "copies").status !== "full") {
        throw new GenerationError("O assistente com IA faz parte do Robô de Copy. Libere o Robô de Copy ou um plano para conversar.", "TOOL_LOCKED");
      }
      return mockAssistantReply(messages[messages.length - 1]?.content ?? "");
    },
    async listPages() {
      const id = me().id;
      return db.pages.filter((p) => p.user_id === id).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((p) => ({ ...p }));
    },
    async createPage({ name, html }) {
      const pg: Page = { id: crypto.randomUUID(), user_id: me().id, name, html, slug: null, published: false, created_at: now(), updated_at: now() };
      db.pages.push(pg);
      commit();
      return { ...pg };
    },
    async savePage(id, patch) {
      Object.assign(myPage(id), patch, { updated_at: now() });
      commit();
    },
    async deletePage(id) {
      myPage(id);
      db.pages = db.pages.filter((p) => p.id !== id);
      commit();
    },
    async publishPage(id, slug) {
      const pg = myPage(id);
      if (slug) {
        if (!/^[a-z0-9][a-z0-9-]{2,59}$/.test(slug)) throw new Error("Use de 3 a 60 letras minúsculas, números e hífen.");
        if (db.pages.some((p) => p.slug === slug && p.id !== id)) throw new Error("Esse endereço já está em uso. Escolha outro.");
        Object.assign(pg, { slug, published: true });
      } else {
        pg.published = false;
      }
      commit();
      return { ...pg };
    },
    async getPublishedPage(slug) {
      const pg = db.pages.find((p) => p.slug === slug.toLowerCase() && p.published);
      return pg ? { name: pg.name, html: pg.html } : null;
    },
    async uploadAsset(image) {
      // No modo demonstração a imagem fica dentro da própria página/carrossel (data URL)
      return `data:${image.mime};base64,${image.data}`;
    },
    async generatePage(req) {
      await new Promise((r) => setTimeout(r, 1500));
      const { p, mode, pay } = chargeFor("paginas", req.model);
      let html = req.template_html ?? "";
      if (!html) {
        const res = await fetch(`/page-templates/${DEMO_PAGE_BY_STYLE[req.brief.style] ?? "jardinagem"}.html`);
        html = await res.text();
      }
      const name = req.brief.name.trim() || "Nova página";
      html = html
        .replace(/<title>[^<]*<\/title>/i, `<title>${escapeHtml(name)}</title>`)
        .replace(/(<h1[^>]*>)[\s\S]*?(<\/h1>)/i, `$1${escapeHtml(name)}$2`);
      const pg: Page = { id: crypto.randomUUID(), user_id: p.id, name, html, slug: null, published: false, created_at: now(), updated_at: now() };
      db.pages.push(pg);
      db.generations.push({
        id: crypto.randomUUID(), user_id: p.id, tool_id: "paginas", title: name, kind: "page", file_url: null, thumb_url: null,
        mode, credits_spent: pay(), saved: false, hidden: false, created_at: now(), content: { page_id: pg.id, mode: req.mode, model: req.model },
      });
      commit();
      return { ...pg };
    },
    async editPageAi({ model, instruction, css, html }) {
      await new Promise((r) => setTimeout(r, 1200));
      chargeEdit(model);
      commit();
      // Sem IA no modo demonstração: devolve o mesmo conteúdo, só registrando o pedido no CSS
      return { css: `${css}\n/* modo demonstração — pedido: ${instruction.replace(/\*\//g, "")} */`, html };
    },
    async addPageSection({ model, instruction }) {
      await new Promise((r) => setTimeout(r, 1200));
      chargeEdit(model);
      commit();
      const title = escapeHtml(instruction.slice(0, 80));
      return {
        css: "",
        html: `<section data-section="${title.split(/\s+/)[0] || "Nova"}" style="padding:64px 20px;text-align:center"><div style="max-width:720px;margin:0 auto"><h2>${title}</h2><p>Prévia de demonstração: conecte o Supabase para a IA criar esta seção de verdade.</p></div></section>`,
      };
    },
    async listCarousels(kind) {
      const id = me().id;
      return db.carousels.filter((c) => c.user_id === id && (c.kind ?? "carrossel") === kind).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((c) => structuredClone(c));
    },
    async createCarousel(c) {
      const item: Carousel = { ...structuredClone(c), id: crypto.randomUUID(), user_id: me().id, created_at: now(), updated_at: now() };
      db.carousels.push(item);
      commit();
      return structuredClone(item);
    },
    async saveCarousel(id, patch) {
      const c = db.carousels.find((x) => x.id === id && x.user_id === me().id);
      if (!c) throw new Error("Carrossel não encontrado");
      Object.assign(c, structuredClone(patch), { updated_at: now() });
      commit();
    },
    async deleteCarousel(id) {
      db.carousels = db.carousels.filter((x) => !(x.id === id && x.user_id === me().id));
      commit();
    },
    async carouselScript({ kind, model, topic, copy, template, count, cta }) {
      await new Promise((r) => setTimeout(r, 1500));
      if (!topic.trim() && !copy.trim()) throw new Error("Escreva o tema ou cole o conteúdo base.");
      const tool = kind === "slides" ? "slides" : "carrosseis";
      const { p, mode, pay } = chargeFor(tool, model);
      const script = mockCarouselScript(topic || copy.split("\n")[0], count, cta);
      if (kind === "slides") script.slides.forEach((s) => { s.notes = `(Notas de demonstração) Explique "${s.title}" com um exemplo prático.`; });
      db.generations.push({
        id: crypto.randomUUID(), user_id: p.id, tool_id: tool, title: script.title, kind: kind === "slides" ? "slides" : "carousel", file_url: null, thumb_url: null,
        mode, credits_spent: pay(), saved: false, hidden: false, created_at: now(), content: { ...script, template, model },
      });
      commit();
      return script;
    },
    async carouselCaption({ model, slides }) {
      await new Promise((r) => setTimeout(r, 1000));
      chargeEdit(model, "carrosseis");
      commit();
      return `${slides[0]?.title ?? "Carrossel"}\n\nLegenda de demonstração: conecte o Supabase para a IA escrever a legenda de verdade.\n\nSalve e compartilhe com quem precisa ver isso.\n\n#conteudo #dicas`;
    },
    async carouselImage({ kind, model, prompt, aspect }) {
      // Imagem cobra o custo de ação extra da ferramenta (igual ao servidor)
      const toolId = kind === "slides" ? "slides" : "carrosseis";
      const imageCost = db.tools.find((t) => t.id === toolId)?.extra_credit_cost ?? 1;
      return simulateGeneration(toolId, model, prompt.slice(0, 80), null, () => renderMockImage(prompt, aspect), { source: "carousel-image" }, imageCost);
    },
    async listInfluencers() {
      const id = me().id;
      return db.influencers.filter((i) => i.user_id === id).sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((i) => structuredClone(i));
    },
    async listPublicInfluencers() {
      return db.influencers.filter((i) => i.public).map((i) => structuredClone(i));
    },
    async getInfluencer(id) {
      const inf = db.influencers.find((i) => i.id === id && (i.user_id === me().id || i.public));
      if (!inf) throw new Error("Influencer não encontrado");
      return structuredClone(inf);
    },
    async createInfluencer(req) {
      await new Promise((r) => setTimeout(r, 1200));
      const acc = toolAccessFor(db, me().id, "influencer");
      if (acc.status === "locked" || acc.status === "disabled") throw new GenerationError(GEN_ERRORS.TOOL_LOCKED, "TOOL_LOCKED");
      if (!req.name.trim()) throw new Error("Dê um nome ao influencer");
      const inf: Influencer = {
        id: crypto.randomUUID(), user_id: me().id, name: req.name.trim(), niche: req.niche, bio: req.bio, age: req.age, gender: req.gender,
        appearance: req.appearance, refs: req.refs, photos: [], cover_url: null, public: false, created_at: now(), updated_at: now(),
        dna: {
          idade: req.age ? `${req.age} anos` : "", genero: req.gender, etnia: "", pele: "", rosto: "", olhos: "", cabelo: "", corpo: "",
          tracos_marcantes: [], estilo: req.niche, descricao_visual: req.appearance || "(modo demonstração: a IA descreve a aparência a partir das fotos)",
        },
      };
      db.influencers.push(inf);
      commit();
      return structuredClone(inf);
    },
    async influencerPhoto({ model, influencer_id, tag }) {
      const inf = db.influencers.find((i) => i.id === influencer_id && i.user_id === me().id);
      if (!inf) throw new Error("Influencer não encontrado");
      const g = await simulateGeneration("influencer", model, `${inf.name} · ${tag}`, null, () => renderMockImage(`${inf.name} ${tag}`, tag === "corpo" ? "9:16" : "4:5"), { influencer_id, tag });
      inf.photos.push({ url: g.file_url!, tag, generation_id: g.id });
      inf.cover_url ??= g.file_url;
      inf.updated_at = now();
      commit();
      return g;
    },
    async updateInfluencer(id, patch) {
      const inf = db.influencers.find((i) => i.id === id && i.user_id === me().id);
      if (!inf) throw new Error("Influencer não encontrado");
      Object.assign(inf, structuredClone(patch), me().role === "admin" ? {} : { public: false }, { updated_at: now() });
      commit();
    },
    async deleteInfluencer(id) {
      db.influencers = db.influencers.filter((i) => !(i.id === id && i.user_id === me().id));
      commit();
    },
    async cloneInfluencer(id) {
      const src = db.influencers.find((i) => i.id === id && i.public);
      if (!src) throw new Error("Influencer não encontrado");
      const copy: Influencer = { ...structuredClone(src), id: crypto.randomUUID(), user_id: me().id, public: false, created_at: now(), updated_at: now() };
      db.influencers.push(copy);
      commit();
      return structuredClone(copy);
    },
    async videoScript({ description }) {
      await new Promise((r) => setTimeout(r, 800));
      return `Olha só isso: ${description.split(/[,.]/)[0].toLowerCase().slice(0, 60)}. Comenta aqui que eu te mando o link!`;
    },
    async startVideo(req) {
      // Sem IA no modo demonstração: registra a geração (com as mesmas regras de crédito) sem arquivo de vídeo
      const g = await simulateGeneration("videos", req.model, req.description.slice(0, 80) || "Vídeo", null, async () => "", {
        status: "done", demo: true, op: req.op, parent_id: req.parent_id ?? null, title: req.description.slice(0, 80),
        params: req, summary: `${req.aspect} · 1× 8s · ${req.style}`, influencer_id: req.influencer_id,
      });
      const saved = db.generations.find((x) => x.id === g.id)!;
      Object.assign(saved, { kind: "video", file_url: null, thumb_url: null });
      commit();
      return { ...saved };
    },
    async videoStatus(id) {
      const g = db.generations.find((x) => x.id === id && x.user_id === me().id);
      return g ? { status: "done", generation: { ...g } } : { status: "failed", error: "Vídeo não encontrado" };
    },
    async copyMasters({ audience, count }) {
      await new Promise((r) => setTimeout(r, 1200));
      if (audience.trim().length < 10) throw new Error("Descreva o público com um pouco mais de detalhe");
      return mockCopies(audience, Math.min(Math.max(count, 1), 10));
    },
    async listTemplates(tool) {
      const id = me().id;
      return db.templates
        .filter((t) => t.tool_id === tool && t.active)
        .sort((a, b) => a.sort - b.sort)
        .map((t) => ({ ...t, favorite: db.favorites.some((f) => f.user_id === id && f.template_id === t.id) }));
    },
    async setFavorite(templateId, favorite) {
      const id = me().id;
      db.favorites = db.favorites.filter((f) => !(f.user_id === id && f.template_id === templateId));
      if (favorite) db.favorites.push({ user_id: id, template_id: templateId });
      const t = db.templates.find((x) => x.id === templateId);
      if (t) t.likes = db.favorites.filter((f) => f.template_id === templateId).length;
      commit();
    },

    async getBranding() {
      return { ...db.branding };
    },
    async listTools() {
      return [...db.tools].sort((a, b) => a.sort - b.sort);
    },
    async listPlans() {
      return [...db.plans].sort((a, b) => a.sort - b.sort);
    },
    async listCreditPacks() {
      const admin = sessionUser() && me().role === "admin";
      return db.creditPacks.filter((p) => p.active || admin).sort((a, b) => a.sort - b.sort);
    },
    async getLanding() {
      return { ...db.landing };
    },
    async listTrainings() {
      const admin = sessionUser() && me().role === "admin";
      return db.trainings.filter((t) => t.published || admin).sort((a, b) => a.sort - b.sort);
    },

    async adminOverview() {
      requireAdmin();
      const monthAgo = Date.now() - 30 * 86400000;
      return {
        total_users: db.profiles.length,
        active_users: db.profiles.filter((p) => p.status === "active").length,
        mrr_cents: db.profiles
          .filter((p) => p.status === "active")
          .reduce((sum, p) => sum + (db.plans.find((pl) => pl.id === p.plan_id)?.price_cents ?? 0), 0),
        generations_30d: db.generations.filter((g) => new Date(g.created_at).getTime() > monthAgo).length,
      };
    },
    async adminListUsers() {
      requireAdmin();
      return db.profiles
        .map((p) => ({ ...p, tools: db.userTools.filter((u) => u.user_id === p.id).map((u) => u.tool_id) }))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async adminUpdateUser(id, patch) {
      requireAdmin();
      const p = db.profiles.find((x) => x.id === id);
      if (p) Object.assign(p, patch);
      commit();
    },
    async adminSetPlan(id, planId) {
      requireAdmin();
      const p = db.profiles.find((x) => x.id === id);
      const plan = db.plans.find((x) => x.id === planId);
      if (!p || !plan) throw new Error("Plano não encontrado");
      p.plan_id = planId;
      if (plan.initial_credits > 0) {
        p.credits += plan.initial_credits;
        addLedger(id, plan.initial_credits, `Créditos do plano ${plan.name}`);
      }
      commit();
    },
    async adminAdjustCredits(id, delta, reason) {
      requireAdmin();
      const p = db.profiles.find((x) => x.id === id);
      if (!p) return;
      p.credits = Math.max(0, p.credits + delta);
      addLedger(id, delta, reason || "Ajuste do admin");
      commit();
    },
    async adminSetUserTool(id, tool, enabled) {
      requireAdmin();
      db.userTools = db.userTools.filter((u) => !(u.user_id === id && u.tool_id === tool));
      if (enabled) db.userTools.push({ user_id: id, tool_id: tool, source: "admin" });
      commit();
    },
    async adminSavePlan(plan) {
      requireAdmin();
      db.plans = [...db.plans.filter((p) => p.id !== plan.id), plan];
      commit();
    },
    async adminDeletePlan(id) {
      requireAdmin();
      if (db.profiles.some((p) => p.plan_id === id)) throw new Error("Há clientes neste plano. Mova-os antes de excluir.");
      db.plans = db.plans.filter((p) => p.id !== id);
      commit();
    },
    async adminSaveTool(tool) {
      requireAdmin();
      db.tools = db.tools.map((t) => (t.id === tool.id ? tool : t));
      commit();
    },
    async adminSaveCreditPack(p) {
      requireAdmin();
      const item: CreditPack = { ...p, id: p.id ?? crypto.randomUUID() };
      db.creditPacks = [...db.creditPacks.filter((x) => x.id !== item.id), item];
      commit();
    },
    async adminDeleteCreditPack(id) {
      requireAdmin();
      db.creditPacks = db.creditPacks.filter((x) => x.id !== id);
      commit();
    },
    async adminSaveLanding(content) {
      requireAdmin();
      db.landing = content;
      commit();
    },
    async adminSaveBranding(branding) {
      requireAdmin();
      db.branding = branding;
      commit();
    },
    async adminUploadLogo(file) {
      requireAdmin();
      if (file.size > 500_000) throw new Error("No modo demonstração use uma imagem de até 500 KB");
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Não foi possível ler a imagem"));
        reader.readAsDataURL(file);
      });
    },
    async adminSaveTraining(t) {
      requireAdmin();
      const item: Training = { ...t, id: t.id ?? crypto.randomUUID() };
      db.trainings = [...db.trainings.filter((x) => x.id !== item.id), item];
      commit();
    },
    async adminDeleteTraining(id) {
      requireAdmin();
      db.trainings = db.trainings.filter((x) => x.id !== id);
      commit();
    },
    async adminListTemplates(tool) {
      requireAdmin();
      return db.templates.filter((t) => t.tool_id === tool).sort((a, b) => a.sort - b.sort);
    },
    async adminSaveTemplate(t) {
      requireAdmin();
      const old = db.templates.find((x) => x.id === t.id);
      const item: Template = {
        ...t, id: t.id ?? crypto.randomUUID(), uses: old?.uses ?? 0, likes: old?.likes ?? 0, created_at: old?.created_at ?? now(),
      };
      db.templates = [...db.templates.filter((x) => x.id !== item.id), item];
      commit();
    },
    async adminDeleteTemplate(id) {
      requireAdmin();
      db.templates = db.templates.filter((x) => x.id !== id);
      db.favorites = db.favorites.filter((f) => f.template_id !== id);
      commit();
    },
    async adminUploadTemplateImage(file) {
      requireAdmin();
      // Reduz a imagem para caber no armazenamento do navegador
      return downscaleToDataUrl(file, 720);
    },
    async adminListPaymentProducts() {
      requireAdmin();
      return db.paymentProducts;
    },
    async adminSavePaymentProduct(p) {
      requireAdmin();
      if (db.paymentProducts.some((x) => x.id !== p.id && x.provider === p.provider && x.external_product_id === p.external_product_id)) {
        throw new Error("Este produto já está cadastrado");
      }
      const item: PaymentProduct = { ...p, id: p.id ?? crypto.randomUUID() };
      db.paymentProducts = [...db.paymentProducts.filter((x) => x.id !== item.id), item];
      commit();
    },
    async adminDeletePaymentProduct(id) {
      requireAdmin();
      db.paymentProducts = db.paymentProducts.filter((x) => x.id !== id);
      commit();
    },
    async adminListPaymentEvents() {
      requireAdmin();
      return db.paymentEvents;
    },
    webhookUrl(provider) {
      if (provider === "stripe") return "https://SEU-PROJETO.supabase.co/functions/v1/stripe-webhook";
      return `https://SEU-PROJETO.supabase.co/functions/v1/payment-webhook?provider=${provider}&token=SEU_WEBHOOK_TOKEN`;
    },

    // Radar: mesmas regras do SQL (0015) — admin ou plano com radar e conta ativa
    async radarStatus() {
      me();
      await seedRadar();
      const last = db.snapshots.reduce<string | null>((m, s) => (!m || s.data > m ? s.data : m), null);
      return {
        last_date: last,
        last_upload: db.miningRuns[0]?.created_at ?? null,
        offers: new Set(db.snapshots.filter((s) => s.data === last).map((s) => s.offer_key)).size,
      };
    },
    async listRadarOffers() {
      await seedRadar();
      return hasRadar() ? computeRadarOffers(db.snapshots) : [];
    },
    async listRadarSnapshots() {
      await seedRadar();
      return hasRadar() ? [...db.snapshots].sort((a, b) => (a.data < b.data ? -1 : 1)) : [];
    },
    async listRadarWatch() {
      const id = me().id;
      return (db.radarWatch ?? []).filter((w) => w.user_id === id).map(({ user_id: _u, ...w }) => { void _u; return w; })
        .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
    },
    async saveRadarWatch(key, patch) {
      const id = me().id;
      db.radarWatch = db.radarWatch ?? [];
      let w = db.radarWatch.find((x) => x.user_id === id && x.offer_key === key);
      if (!w) { w = { user_id: id, offer_key: key, status: "acompanhando", nota: "", created_at: now(), updated_at: now() }; db.radarWatch.push(w); }
      Object.assign(w, patch, { updated_at: now() }, patch.nota !== undefined ? { nota: patch.nota.slice(0, 2000) } : {});
      commit();
      const { user_id: _u, ...out } = w; void _u;
      return out;
    },
    async removeRadarWatch(key) {
      const id = me().id;
      db.radarWatch = (db.radarWatch ?? []).filter((x) => !(x.user_id === id && x.offer_key === key));
      commit();
    },
    async adminListMiningRuns() {
      requireAdmin();
      return db.miningRuns;
    },
    async adminUploadMining(file, rows) {
      requireAdmin();
      const dates = rows.map((r) => r.data).sort();
      const run: MiningRun = {
        id: crypto.randomUUID(), file_name: file.name.slice(0, 200), notes: file.notes.slice(0, 1000), rows_count: rows.length,
        min_date: dates[0] ?? null, max_date: dates[dates.length - 1] ?? null, created_at: now(),
      };
      let replaced = 0;
      for (const r of rows) {
        const snap: RadarSnapshot = { ...r, offer_key: offerKey(r.page_id, r.oferta) };
        const i = db.snapshots.findIndex((s) => s.data === snap.data && s.offer_key === snap.offer_key);
        if (i >= 0) { db.snapshots[i] = snap; replaced++; } else db.snapshots.push(snap);
      }
      db.miningRuns.unshift(run);
      commit();
      return { inserted: rows.length - replaced, replaced };
    },

    // Ofertas: mesmas regras da 0016 (dono, fase inicial pela origem, fase só muda com histórico, nada apagado)
    async listOffers() {
      const p = me();
      return db.offers.filter((o) => o.user_id === p.id).sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
    },
    async getOffer(id) {
      const p = me();
      return db.offers.find((o) => o.id === id && o.user_id === p.id) ?? null;
    },
    async createOffer(o) {
      const p = me();
      const nome = o.nome.trim().slice(0, 120);
      if (!nome) throw new Error("Dê um nome à oferta.");
      const offer: Offer = {
        id: crypto.randomUUID(), user_id: p.id, nome, origem: o.origem, fase: o.origem === "radar" ? "analise" : "modelagem",
        radar_ref: o.radar_ref ?? null, dna: o.dna ?? {}, economics: {}, prelaunch: {}, archived_at: null, created_at: now(), updated_at: now(),
      };
      db.offers.push(offer);
      commit();
      return offer;
    },
    async updateOffer(id, patch) {
      const p = me();
      const i = db.offers.findIndex((o) => o.id === id && o.user_id === p.id);
      if (i < 0) throw offerError("OFFER_NOT_FOUND");
      db.offers[i] = { ...db.offers[i], ...patch, updated_at: now() };
      commit();
      return db.offers[i];
    },
    async moveOfferPhase(id, to, gate, checklist, note) {
      const p = me();
      const i = db.offers.findIndex((o) => o.id === id && o.user_id === p.id);
      if (i < 0) throw offerError("OFFER_NOT_FOUND");
      const o = db.offers[i];
      if (o.archived_at) throw offerError("OFFER_ARCHIVED");
      const phases: OfferPhase[] = ["analise", "modelagem", "criacao", "pre_lancamento", "em_teste", "decisao", "encerrada"];
      if (!phases.includes(to)) throw offerError("BAD_PHASE");
      if (o.fase === to) throw offerError("SAME_PHASE");
      db.offerEvents.push({
        id: db.offerEvents.length + 1, offer_id: o.id, de: o.fase, para: to, portao: gate, checklist, nota: note.slice(0, 2000), created_at: now(),
      });
      db.offers[i] = { ...o, fase: to, updated_at: now() };
      commit();
      return db.offers[i];
    },
    async listOfferEvents(offerId) {
      const p = me();
      if (!db.offers.some((o) => o.id === offerId && o.user_id === p.id)) return [];
      return db.offerEvents.filter((e) => e.offer_id === offerId).sort((a, b) => b.id - a.id);
    },

    // ---------------------------------------------------------------- F3
    async listMethodActions() {
      return [...db.actions].sort((a, b) => a.sort - b.sort);
    },
    async adminSaveMethodAction(a) {
      requireAdmin();
      db.actions = db.actions.map((x) => (x.id === a.id ? { ...x, ...a } : x));
      commit();
    },
    async listHypotheses(offerId) {
      myOffer(offerId);
      return db.hypotheses.filter((h) => h.offer_id === offerId).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    },
    async createHypothesis(h) {
      myOffer(h.offer_id);
      if (!h.hipotese.trim()) throw new Error("Escreva a hipótese.");
      const row: Hypothesis = { ...h, id: crypto.randomUUID(), user_id: me().id, generation_id: null, status: "aberta", created_at: now() };
      db.hypotheses.push(row);
      commit();
      return row;
    },
    async updateHypothesis(id, patch) {
      const h = db.hypotheses.find((x) => x.id === id && x.user_id === me().id);
      if (!h) throw new Error("Hipótese não encontrada");
      Object.assign(h, patch);
      commit();
    },
    async attachGenerationToOffer(generationId, offerId, hypothesisId) {
      const g = db.generations.find((x) => x.id === generationId && x.user_id === me().id);
      if (!g || !db.offers.some((o) => o.id === offerId && o.user_id === me().id)) return;
      g.offer_id = offerId;
      g.hypothesis_id = hypothesisId && db.hypotheses.some((h) => h.id === hypothesisId && h.offer_id === offerId) ? hypothesisId : null;
      if (g.hypothesis_id) {
        const h = db.hypotheses.find((x) => x.id === g.hypothesis_id)!;
        if (!h.generation_id) h.generation_id = g.id;
      }
      commit();
    },
    async adminListKnowledge() {
      requireAdmin();
      return [...db.knowledge].sort((a, b) => a.sort - b.sort);
    },
    async adminSaveKnowledge(doc) {
      requireAdmin();
      if (!/^[a-z0-9-]{2,60}$/.test(doc.key)) throw new Error("Chave inválida: use letras minúsculas, números e hífen.");
      db.knowledge = [...db.knowledge.filter((k) => k.key !== doc.key), { ...doc, updated_at: now() }];
      commit();
    },

    // ---------------------------------------------------------------- F4 (IA simulada)
    async analyzeOffer(o) {
      await new Promise((r) => setTimeout(r, 1200));
      const offer = myOffer(o.offerId);
      if (!offer.radar_ref && o.material.trim().length < 40) throw new Error("Cole o material da oferta de referência (anúncios, página, checkout) para a análise.");
      const g = chargeAction("analise", `Análise · ${offer.nome}`);
      g.offer_id = offer.id;
      g.content = { kind: "analise", analise: mockAnalysis(offer, o.material), material_chars: o.material.length, model: o.model };
      db.generations.push(g);
      commit();
      return { ...g };
    },
    async buildOffer(o) {
      await new Promise((r) => setTimeout(r, 1200));
      const offer = myOffer(o.offerId);
      const g = chargeAction("modelagem", `Modelagem · ${offer.nome}`);
      g.offer_id = offer.id;
      g.content = { kind: "modelagem", modelagem: mockBuild(offer), model: o.model };
      db.generations.push(g);
      commit();
      return { ...g };
    },

    // ---------------------------------------------------------------- F5
    async listExperiments(offerId) {
      myOffer(offerId);
      return db.experiments.filter((e) => e.offer_id === offerId).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    },
    async createExperiment(e) {
      myOffer(e.offer_id);
      if (!e.nome.trim()) throw new Error("Dê um nome ao teste.");
      const row: Experiment = { ...e, nome: e.nome.trim().slice(0, 120), id: crypto.randomUUID(), user_id: me().id, fim: null, status: "ativo", created_at: now() };
      db.experiments.push(row);
      commit();
      return row;
    },
    async updateExperiment(id, patch) {
      Object.assign(myExperiment(id), patch);
      commit();
    },
    async listExperimentMetrics(experimentId) {
      myExperiment(experimentId);
      return db.metrics.filter((m) => m.experiment_id === experimentId).sort((a, b) => (a.data < b.data ? -1 : 1));
    },
    async uploadExperimentMetrics(experimentId, rows) {
      myExperiment(experimentId);
      let replaced = 0;
      for (const r of rows) {
        const i = db.metrics.findIndex((m) => m.experiment_id === experimentId && m.fonte === r.fonte && m.data === r.data && m.anuncio === r.anuncio);
        const row: ExperimentMetric = { ...r, id: i >= 0 ? db.metrics[i].id : db.metrics.length + 1 + Math.floor(Math.random() * 1e6), experiment_id: experimentId };
        if (i >= 0) { db.metrics[i] = row; replaced++; } else db.metrics.push(row);
      }
      commit();
      return { inserted: rows.length - replaced, replaced };
    },
    async listDecisions(offerId) {
      myOffer(offerId);
      return db.decisions.filter((d) => d.offer_id === offerId).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    },
    async createDecision(d) {
      myOffer(d.offer_id);
      const row: OfferDecision = {
        ...d, id: crypto.randomUUID(), user_id: me().id, fatos: [], hipoteses: [], metricas: {}, origem: "cliente", generation_id: null, created_at: now(),
        confianca: Math.max(0, Math.min(100, Math.round(d.confianca))),
      };
      db.decisions.push(row);
      commit();
      return row;
    },
    async advise(o) {
      await new Promise((r) => setTimeout(r, 1000));
      const offer = myOffer(o.offerId);
      const exp = myExperiment(o.experimentId);
      const rows = db.metrics.filter((m) => m.experiment_id === exp.id);
      const metrics = computeMetrics(rows, offer.economics);
      const base = { offer_id: offer.id, experiment_id: exp.id, user_id: me().id, origem: "consultor" as const, created_at: now(), id: crypto.randomUUID() };
      if (!metrics.dados_suficientes) {
        const decision: OfferDecision = {
          ...base, decisao: "coletar_dados", confianca: 0, generation_id: null, hipoteses: [], metricas: metrics, fatos: factLines(metrics),
          motivo: `Ainda não há dados para decidir: ${metrics.vendas} de ${metrics.min_vendas} vendas e R$ ${metrics.gasto.toFixed(2)} de R$ ${(metrics.min_gasto ?? 0).toFixed(2)} de gasto mínimo.`,
          acao: "Manter o teste rodando até atingir o mínimo de vendas ou de gasto definido nos parâmetros da oferta.",
          por_que_nao: "Sem dados suficientes, qualquer decisão seria palpite.",
        };
        db.decisions.push(decision);
        commit();
        return { decision, metrics };
      }
      const g = chargeAction("consultor", `Consultor · ${offer.nome}`);
      const a = mockAdvice(metrics, metricsByAd(rows, offer.economics));
      g.offer_id = offer.id;
      g.content = { kind: "consultor", conselho: a, metricas: metrics, model: o.model };
      db.generations.push(g);
      const decision: OfferDecision = { ...base, ...a, fatos: [...factLines(metrics), ...a.fatos], metricas: metrics, generation_id: g.id };
      db.decisions.push(decision);
      commit();
      return { decision, metrics };
    },

    // ---------------------------------------------------------------- F6
    async getPostmortem(offerId) {
      myOffer(offerId);
      return db.postmortems.find((p) => p.offer_id === offerId) ?? null;
    },
    async savePostmortem(p) {
      myOffer(p.offer_id);
      const cur = db.postmortems.find((x) => x.offer_id === p.offer_id);
      const row: Postmortem = { ...(cur ?? { id: crypto.randomUUID(), experiment_id: null, user_id: me().id, created_at: now() }), ...p, updated_at: now() };
      db.postmortems = [...db.postmortems.filter((x) => x.offer_id !== p.offer_id), row];
      commit();
      return row;
    },
    async listPatterns() {
      const id = me().id;
      return db.patterns.filter((p) => p.user_id === id || p.user_id === null).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    },
    async createPattern(p) {
      const { global, ...rest } = p;
      if (global) requireAdmin();
      if (rest.texto.trim().length < 3) throw new Error("Escreva o padrão.");
      const row: Pattern = { ...rest, texto: rest.texto.trim().slice(0, 600), id: crypto.randomUUID(), user_id: global ? null : me().id, ativo: true, created_at: now() };
      db.patterns.push(row);
      commit();
      return row;
    },
    async openBillingPortal() {
      throw new Error("O portal de assinatura do Stripe funciona com o Supabase ligado (fora do modo demonstração).");
    },
    // Demonstração: sem Stripe. O checkout "aprova" na hora e o upsell/downsell mudam a conta logada.
    async startCheckout(o) {
      return { url: `/obrigado?session_id=demo_${o.interval}${o.bump ? "_bump" : ""}` };
    },
    async checkoutSession(sessionId) {
      const year = sessionId.includes("year");
      const amount = (year ? PRICING.radar.annual_cents : 0) + (sessionId.includes("bump") ? PRICING.order_bump_kit.price_cents : 0);
      return { status: "complete", mode: year ? "payment" : "subscription", amount: amount / 100, currency: "BRL", trial: !year, email: sessionUser()?.email ?? null };
    },
    async upgradeToPro() {
      const p = me();
      const pro = db.plans.find((x) => x.id === "pro");
      if (!pro) throw new Error("Plano Pro não encontrado");
      p.plan_id = "pro";
      p.credits += pro.initial_credits;
      addLedger(p.id, pro.initial_credits, "Upgrade para o Pro");
      commit();
    },
    async buyDownsellCredits() {
      const p = me();
      p.credits += PRICING.credits_20.credits;
      addLedger(p.id, PRICING.credits_20.credits, `Compra: ${PRICING.credits_20.name}`);
      commit();
      return { credits: PRICING.credits_20.credits };
    },
    async trackEvent(name, props = {}) {
      const u = sessionUser();
      if (!u || !/^[a-z][a-z0-9_]{1,59}$/.test(name)) return;
      db.events = [...(db.events ?? []).slice(-499), { user_id: u.id, name, props, created_at: now() }];
      commit();
    },
    async cancelSubscription() {
      // Demonstração: sem Stripe, o acesso "continua" por mais 30 dias, como no fim de um período mensal
      const p = me();
      if (!p.plan_id || p.plan_id === "free") throw new Error("Você está no plano Teste: não há assinatura para cancelar.");
      if (!p.plan_cancel_at) p.plan_cancel_at = new Date(Date.now() + 30 * 86400000).toISOString();
      commit();
      return { access_until: p.plan_cancel_at };
    },
    async updatePattern(id, patch) {
      const p = db.patterns.find((x) => x.id === id);
      if (!p || (p.user_id !== me().id && !(p.user_id === null && me().role === "admin"))) throw new Error("Padrão não encontrado");
      Object.assign(p, patch);
      commit();
    },
  };
}
