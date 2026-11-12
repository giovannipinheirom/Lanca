// Fluxo comum das ferramentas que geram imagem (Criativos, Thumbnails, Fotos Pro):
// confere acesso e desconta créditos -> gera -> salva no Storage -> completa o registro.
// Se algo falhar, devolve os créditos e apaga o registro.
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { adminClient, json, resolveApiKey, storageRef } from "./supabase.ts";
import { AiError, generateImage, generateJson, getModel, type Aspect, type InputImage, modelFor } from "./ai.ts";
import { attachOffer, offerContext, offerVisualNote } from "./offerContext.ts";

export const ERRORS: Record<string, [number, string]> = {
  // 402 (briefing de 12/11/2026, §2): uso grátis já consumido; a tela mostra o cadeado e o upgrade
  TOOL_LOCKED: [402, "Você já usou a geração grátis desta ferramenta. Libere ilimitado no Pro."],
  NO_CREDITS: [402, "Seus créditos acabaram. Recarregue ou mude de plano para continuar."],
  USER_BLOCKED: [403, "Sua conta está bloqueada."],
  FACE_CONSENT: [403, "Antes de enviar fotos de rosto, aceite o consentimento na tela da ferramenta (LGPD)."],
  MISSING_USER_KEY: [400, "Seu plano usa sua própria chave de API. Cadastre a chave em Configurações > Chaves de API."],
  MISSING_PLATFORM_KEY: [500, "A plataforma ainda não tem chave de API configurada. Avise o suporte."],
};

// Custo das ações extras com IA da ferramenta (edição de página, legenda, imagem de carrossel),
// definido em Administração > Ferramentas
// deno-lint-ignore no-explicit-any
export async function extraCost(db: any, tool: string) {
  const { data } = await db.from("tools").select("extra_credit_cost").eq("id", tool).single();
  return Number(data?.extra_credit_cost ?? 1);
}

export function errorResponse(e: unknown, fallback: string) {
  const msg = e instanceof Error ? e.message : String(e);
  const code = Object.keys(ERRORS).find((k) => msg.includes(k));
  if (code) return json({ error: ERRORS[code][1], code }, ERRORS[code][0]);
  if (e instanceof AiError) return json({ error: msg }, 502);
  console.error(e);
  return json({ error: fallback }, 500);
}

function toBase64(buf: Uint8Array) {
  let bin = "";
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(bin);
}

// Baixa uma imagem só de endereços confiáveis (evita usar o servidor para acessar qualquer URL)
export async function fetchAllowedImage(url: string): Promise<InputImage> {
  const ref = storageRef(url);
  // Bucket privado: baixa com a chave de serviço (os caminhos têm UUID e não dá para adivinhar)
  if (ref?.bucket === "generations") {
    const { data, error } = await adminClient().storage.from("generations").download(ref.path);
    if (error || !data) throw new AiError("Não foi possível carregar a imagem de referência.");
    return { mime: (data.type || "image/jpeg").split(";")[0], data: toBase64(new Uint8Array(await data.arrayBuffer())) };
  }
  const allowed = !!ref || /^https:\/\/(i\.ytimg\.com|img\.youtube\.com)\/vi\/[\w-]{11}\//.test(url);
  if (!allowed) throw new AiError("Imagem de referência inválida.");
  const r = await fetch(ref?.url ?? url);
  if (!r.ok) throw new AiError("Não foi possível carregar a imagem de referência.");
  return { mime: (r.headers.get("content-type") ?? "image/jpeg").split(";")[0], data: toBase64(new Uint8Array(await r.arrayBuffer())) };
}

// Confere acesso (sem cobrar), para chamadas auxiliares como análise de imagem
// LGPD (seção 10): fotos de rosto só com o consentimento específico registrado no perfil (admin não precisa)
export async function requireFaceConsent(db: SupabaseClient, userId: string) {
  const { data } = await db.from("profiles").select("face_consent_at, role").eq("id", userId).maybeSingle();
  if (!data?.face_consent_at && data?.role !== "admin") throw new Error("FACE_CONSENT");
}

export async function requireAccess(db: SupabaseClient, userId: string, tool: string) {
  const { data } = await db.rpc("tool_access", { p_user: userId, p_tool: tool });
  const status = data?.[0]?.status;
  if (status === "locked" || status === "disabled") throw new Error("TOOL_LOCKED");
}

export async function runImageGeneration(opts: {
  userId: string;
  tool: "criativos" | "thumbnails" | "fotos" | "carrosseis" | "influencer" | "slides";
  title: string;
  modelId: string;
  aspect: Aspect;
  // Monta prompt e imagens depois de cobrar (pode baixar referências)
  prepare: (db: SupabaseClient) => Promise<{ prompt: string; images: InputImage[] }>;
  content: Record<string, unknown>;
  // Depois de salvar (ex.: incluir a foto na galeria do influencer)
  onSaved?: (db: SupabaseClient, generation: { id: string; file_url: string }) => Promise<void>;
  // Custo diferente do da ferramenta (ex.: imagem de carrossel cobra como um criativo)
  cost?: number;
  // Usada de dentro de uma oferta (F3): o prompt recebe o contexto dela e a geração guarda offer_id e a hipótese
  offer?: { id: unknown; hypothesis?: unknown };
}) {
  const db = adminClient();
  const { data: gen, error: startErr } = await db.rpc("start_generation", {
    p_user: opts.userId, p_tool: opts.tool, p_title: opts.title.slice(0, 120), p_kind: "image",
    ...(opts.cost !== undefined ? { p_cost: opts.cost } : {}),
  });
  if (startErr) return errorResponse(new Error(startErr.message), "Não foi possível iniciar a geração");

  try {
    const offer = opts.offer ? await attachOffer(db, gen.id, opts.userId, opts.offer.id, opts.offer.hypothesis) : null;
    const prepared = await opts.prepare(db);
    const prompt = offer ? prepared.prompt + offerVisualNote(offer) : prepared.prompt;
    const images = prepared.images;
    const model = modelFor(opts.modelId, "nano-banana-2", "image", gen.mode);
    const apiKey = await resolveApiKey(opts.userId, model.provider);
    const out = await generateImage({ model, apiKey, prompt, images, aspect: opts.aspect });

    const ext = out.mime.includes("jpeg") ? "jpg" : out.mime.split("/")[1] ?? "png";
    const path = `${opts.userId}/${opts.tool}/${gen.id}.${ext}`;
    const up = await db.storage.from("generations").upload(path, out.bytes, { contentType: out.mime, upsert: true });
    if (up.error) throw new Error(up.error.message);
    const url = db.storage.from("generations").getPublicUrl(path).data.publicUrl;

    const { data: saved, error: updErr } = await db.from("generations").update({
      file_url: url,
      thumb_url: url,
      content: { ...opts.content, model: opts.modelId, aspect: opts.aspect, prompt },
    }).eq("id", gen.id).select().single();
    if (updErr) throw new Error(updErr.message);
    if (opts.onSaved) await opts.onSaved(db, { id: gen.id, file_url: url });
    return json({ generation: saved });
  } catch (e) {
    await db.rpc("refund_generation", { p_generation: gen.id });
    return errorResponse(e, "Falha ao gerar a imagem. Tente de novo.");
  }
}

// Mesmo fluxo para ferramentas de texto (Copies): o resultado vai em generations.content
export async function runTextGeneration<T>(opts: {
  userId: string;
  tool: "copies" | "analise" | "modelagem" | "consultor";
  title: string;
  modelId: string;
  system: string;
  user: string;
  // Valida/normaliza a resposta da IA e devolve o título final e o conteúdo a salvar
  finish: (raw: T) => { title: string; content: Record<string, unknown> };
  offer?: { id: unknown; hypothesis?: unknown };
  // Depois de salvar (ex.: o consultor grava a decisão)
  onSaved?: (db: SupabaseClient, generation: { id: string; content: Record<string, unknown> }) => Promise<Record<string, unknown> | void>;
}) {
  const db = adminClient();
  const { data: gen, error: startErr } = await db.rpc("start_generation", {
    p_user: opts.userId, p_tool: opts.tool, p_title: opts.title.slice(0, 120), p_kind: "text",
  });
  if (startErr) return errorResponse(new Error(startErr.message), "Não foi possível iniciar a geração");

  try {
    const offer = opts.offer ? await attachOffer(db, gen.id, opts.userId, opts.offer.id, opts.offer.hypothesis) : null;
    const userPrompt = offer ? `${await offerContext(db, opts.userId, offer)}

---

${opts.user}` : opts.user;
    const model = modelFor(opts.modelId, "gemini-flash", "text", gen.mode);
    const apiKey = await resolveApiKey(opts.userId, model.provider);
    const raw = await generateJson<T>({ model, apiKey, system: opts.system, user: userPrompt });
    const { title, content } = opts.finish(raw);
    const { data: saved, error: updErr } = await db.from("generations").update({
      title: (title || opts.title).slice(0, 120),
      // De onde veio o texto (estudo de 11/11/2026: mostrar o que entrou): a oferta e se a voz do autor foi usada
      content: { ...content, model: opts.modelId, ...(offer ? { origem: { oferta: offer.nome, voz: !!String(offer.dna?.voz ?? "").trim() } } : {}) },
    }).eq("id", gen.id).select().single();
    if (updErr) throw new Error(updErr.message);
    const extra = opts.onSaved ? await opts.onSaved(db, { id: gen.id, content: saved.content }) : undefined;
    return json({ generation: saved, ...(extra ?? {}) });
  } catch (e) {
    await db.rpc("refund_generation", { p_generation: gen.id });
    return errorResponse(e, opts.tool === "copies" ? "Falha ao gerar a copy. Tente de novo." : "Falha ao gerar a resposta da IA. Tente de novo.");
  }
}
