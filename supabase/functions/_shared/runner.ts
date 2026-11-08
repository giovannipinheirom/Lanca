// Fluxo comum das ferramentas que geram imagem (Criativos, Thumbnails, Fotos Pro):
// confere acesso e desconta créditos -> gera -> salva no Storage -> completa o registro.
// Se algo falhar, devolve os créditos e apaga o registro.
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { adminClient, json, resolveApiKey, storageRef } from "./supabase.ts";
import { AiError, generateImage, generateJson, getModel, type Aspect, type InputImage } from "./ai.ts";

export const ERRORS: Record<string, [number, string]> = {
  TOOL_LOCKED: [403, "Você não tem acesso a esta ferramenta. Libere o acesso para continuar."],
  NO_CREDITS: [402, "Seus créditos acabaram. Recarregue ou mude de plano para continuar."],
  USER_BLOCKED: [403, "Sua conta está bloqueada."],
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
}) {
  const db = adminClient();
  const { data: gen, error: startErr } = await db.rpc("start_generation", {
    p_user: opts.userId, p_tool: opts.tool, p_title: opts.title.slice(0, 120), p_kind: "image",
    ...(opts.cost !== undefined ? { p_cost: opts.cost } : {}),
  });
  if (startErr) return errorResponse(new Error(startErr.message), "Não foi possível iniciar a geração");

  try {
    const { prompt, images } = await opts.prepare(db);
    const model = getModel(opts.modelId, "nano-banana-2");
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
  tool: "copies";
  title: string;
  modelId: string;
  system: string;
  user: string;
  // Valida/normaliza a resposta da IA e devolve o título final e o conteúdo a salvar
  finish: (raw: T) => { title: string; content: Record<string, unknown> };
}) {
  const db = adminClient();
  const { data: gen, error: startErr } = await db.rpc("start_generation", {
    p_user: opts.userId, p_tool: opts.tool, p_title: opts.title.slice(0, 120), p_kind: "text",
  });
  if (startErr) return errorResponse(new Error(startErr.message), "Não foi possível iniciar a geração");

  try {
    const model = getModel(opts.modelId, "gemini-flash");
    const apiKey = await resolveApiKey(opts.userId, model.provider);
    const raw = await generateJson<T>({ model, apiKey, system: opts.system, user: opts.user });
    const { title, content } = opts.finish(raw);
    const { data: saved, error: updErr } = await db.from("generations").update({
      title: (title || opts.title).slice(0, 120),
      content: { ...content, model: opts.modelId },
    }).eq("id", gen.id).select().single();
    if (updErr) throw new Error(updErr.message);
    return json({ generation: saved });
  } catch (e) {
    await db.rpc("refund_generation", { p_generation: gen.id });
    return errorResponse(e, "Falha ao gerar a copy. Tente de novo.");
  }
}
