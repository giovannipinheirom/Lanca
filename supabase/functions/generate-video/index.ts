// Vídeos (Fase 7), com Gemini Omni Flash em segundo plano:
// { action: "script", model, description, language, emotion } -> { script }   (sem custo; fala de ~8 s)
// { action: "start", model, op: "new" | "refine" | "extend" | "vary", parent_id?, instruction?, mode, description, style,
//   aspect, resolution, script, language, emotion, voice, ambience, image?, influencer_id? } -> { generation }   (cobra 1 geração de Vídeos)
// { action: "status", generation_id } -> { generation, status: "processing" | "done" | "failed", error? }
import { attachOffer, offerVisualNote } from "../_shared/offerContext.ts";
import { adminClient, corsHeaders, getUser, json, resolveApiKey } from "../_shared/supabase.ts";
import { AiError, generateText, getModel, type InputImage } from "../_shared/ai.ts";
import { errorResponse, fetchAllowedImage, requireAccess } from "../_shared/runner.ts";
import { cleanParams, omniStart, omniStatus, scriptSystem, videoPrompt } from "../_shared/videos.ts";
import { PRICING } from "../_shared/pricing.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const db = adminClient();

  if (body.action === "script") {
    const description = String(body.description ?? "").trim().slice(0, 2000);
    if (description.length < 5) return json({ error: "Descreva o vídeo primeiro" }, 400);
    try {
      await requireAccess(db, user.id, "videos");
      const model = getModel(String(body.model ?? ""), "gemini-flash");
      const apiKey = await resolveApiKey(user.id, model.provider);
      const p = cleanParams(body);
      const script = await generateText({
        model, apiKey, system: scriptSystem(p.language), fast: true,
        messages: [{ role: "user", content: `Vídeo: ${description}\nEmoção: ${p.emotion}` }],
      });
      return json({ script: script.replace(/^["“]|["”]$/g, "").slice(0, 300) });
    } catch (e) {
      return errorResponse(e, "Não foi possível escrever o roteiro.");
    }
  }

  if (body.action === "start") {
    const op = ["new", "refine", "extend", "vary"].includes(body.op) ? body.op : "new";
    type ParentGen = { id: string; content: Record<string, unknown>; file_url: string | null };
    let parent: ParentGen | null = null;
    if (op !== "new") {
      const { data } = await db.from("generations").select("id, content, file_url").eq("id", String(body.parent_id ?? "")).eq("user_id", user.id).eq("tool_id", "videos").maybeSingle();
      if (!data?.content) return json({ error: "Vídeo original não encontrado" }, 404);
      parent = data as ParentGen;
    }
    // Refinar/estender/variar partem dos parâmetros do vídeo original
    const p = cleanParams(parent ? (parent.content.params as Record<string, unknown>) : body);
    const instruction = String(body.instruction ?? "").trim().slice(0, 1500);
    if (op === "new" && p.description.length < 5) return json({ error: "Descreva o vídeo" }, 400);
    if ((op === "refine" || op === "extend") && instruction.length < 3) return json({ error: op === "refine" ? "Diga o que mudar no vídeo" : "Diga o que acontece na continuação" }, 400);

    const title = op === "new" ? p.description.slice(0, 80) : `${String(parent!.content.title ?? "Vídeo").slice(0, 60)} · ${op === "refine" ? "refinado" : op === "extend" ? "estendido" : "variação"}`;
    const { data: gen, error: startErr } = await db.rpc("start_generation", { p_user: user.id, p_tool: "videos", p_title: title.slice(0, 120), p_kind: "video" });
    if (startErr) return errorResponse(new Error(startErr.message), "Não foi possível iniciar o vídeo");

    // Uso grátis (briefing de 12/11/2026, §2): só vídeo novo, vertical 9:16 e curto (custa 8 créditos ao dono)
    if (gen.mode === "trial") {
      if (op !== "new") {
        await db.rpc("refund_generation", { p_generation: gen.id });
        return json({ error: "No uso grátis dá para gerar um vídeo novo. Refinar, estender e variar ficam liberados no Pro.", code: "TOOL_LOCKED" }, 402);
      }
      p.aspect = PRICING.free_use.video_aspect as typeof p.aspect;
    }

    try {
      const model = getModel(String(body.model ?? ""), "omni-flash");
      const apiKey = await resolveApiKey(user.id, "google");
      const images: InputImage[] = [];
      let influencer: { name: string; dna: Record<string, unknown> } | undefined;
      const influencerId = String((parent?.content.influencer_id as string) ?? body.influencer_id ?? "");
      if (op === "new" || op === "vary") {
        if (influencerId) {
          const { data: inf } = await db.from("influencers").select("name, dna, refs, photos, user_id, public").eq("id", influencerId).maybeSingle();
          if (!inf || (inf.user_id !== user.id && !inf.public)) throw new Error("Influencer não encontrado");
          influencer = { name: inf.name, dna: inf.dna };
          const urls = [...(inf.photos as { url: string }[]).map((x) => x.url), ...(inf.refs as string[])].slice(0, 3);
          images.push(...await Promise.all(urls.map((u) => fetchAllowedImage(u))));
        }
        if (op === "new" && body.image?.data) images.unshift({ mime: String(body.image.mime), data: String(body.image.data) });
        else if (op === "vary" && typeof parent?.content.image_url === "string") images.unshift(await fetchAllowedImage(parent.content.image_url));
      }

      const prompt = op === "refine" ? `Edite o vídeo anterior: ${instruction}. Mantenha o resto igual.`
        : op === "extend" ? `Continue o vídeo a partir do último quadro, com cerca de 8 segundos a mais: ${instruction}. Mantenha personagens, cenário e estilo.`
          : videoPrompt(p, { refCount: images.length, hasImage: op === "new" ? !!body.image?.data : !!parent?.content.image_url, influencer });

      // Refinar/estender mandam o próprio vídeo anterior (guardado no nosso Storage)
      let video: InputImage | undefined;
      if (op === "refine" || op === "extend") {
        const parentUrl = String(parent!.file_url ?? "");
        if (!parentUrl) throw new AiError("O vídeo original ainda não terminou de gerar.");
        video = await fetchAllowedImage(parentUrl);
        if (video.data.length > 25_000_000) throw new AiError("Este vídeo ficou grande demais para estender ou refinar. Gere um novo a partir dele com Variar.");
        if (!video.mime.startsWith("video/")) video = { ...video, mime: "video/mp4" };
      }
      const offer = op === "new" ? await attachOffer(db, gen.id, user.id, body.offer_id, body.hypothesis) : null;
      const interactionId = await omniStart({
        apiKey, model: model.apiModel, prompt: offer ? prompt + offerVisualNote(offer) : prompt, images, aspect: p.aspect, resolution: p.resolution, video,
        task: op === "refine" ? "edit" : op === "extend" ? "extend" : undefined,
      });

      // A extensão devolve o vídeo inteiro: duração do original + 8 s
      const parentSeconds = Number(parent?.content.seconds ?? 8) || 8;
      const seconds = op === "extend" ? parentSeconds + 8 : op === "refine" ? parentSeconds : 8;
      if (gen.mode === "trial" && seconds > PRICING.free_use.video_max_seconds) throw new AiError("O vídeo grátis vai até 15 segundos.");

      // Imagem de partida fica guardada para "Variar"
      let imageUrl: string | null = (parent?.content.image_url as string) ?? null;
      if (op === "new" && body.image?.data) {
        const path = `${user.id}/videos/${gen.id}-inicio.${String(body.image.mime).includes("png") ? "png" : "jpg"}`;
        const up = await db.storage.from("generations").upload(path, Uint8Array.from(atob(body.image.data), (c) => c.charCodeAt(0)), { contentType: String(body.image.mime), upsert: true });
        if (!up.error) imageUrl = db.storage.from("generations").getPublicUrl(path).data.publicUrl;
      }

      const { data: saved, error: updErr } = await db.from("generations").update({
        thumb_url: imageUrl,
        content: {
          status: "processing", interaction_id: interactionId, op, parent_id: parent?.id ?? null, title, prompt, params: p,
          influencer_id: influencerId || null, image_url: imageUrl, instruction: instruction || null, model: model.apiModel, started_at: new Date().toISOString(),
          seconds, summary: `${p.aspect} · ${seconds}s${op === "extend" ? " (estendido)" : ""} · ${p.style}`,
        },
      }).eq("id", gen.id).select().single();
      if (updErr) throw new Error(updErr.message);
      return json({ generation: saved });
    } catch (e) {
      await db.rpc("refund_generation", { p_generation: gen.id });
      return errorResponse(e, "Falha ao iniciar o vídeo. Tente de novo.");
    }
  }

  if (body.action === "status") {
    const { data: gen } = await db.from("generations").select("*").eq("id", String(body.generation_id ?? "")).eq("user_id", user.id).eq("tool_id", "videos").maybeSingle();
    if (!gen) return json({ status: "failed", error: "Vídeo não encontrado (os créditos de gerações que falham são devolvidos)." });
    const c = (gen.content ?? {}) as Record<string, unknown>;
    if (c.status === "done" || gen.file_url) return json({ generation: gen, status: "done" });
    try {
      const apiKey = await resolveApiKey(user.id, "google");
      const st = await omniStatus(apiKey, String(c.interaction_id ?? ""));
      if (st.status === "completed" && st.bytes) {
        const path = `${user.id}/videos/${gen.id}.mp4`;
        const up = await db.storage.from("generations").upload(path, st.bytes, { contentType: "video/mp4", upsert: true });
        if (up.error) throw new Error(up.error.message);
        const url = db.storage.from("generations").getPublicUrl(path).data.publicUrl;
        const { data: saved } = await db.from("generations").update({
          file_url: url, content: { ...c, status: "done", finished_at: new Date().toISOString() },
        }).eq("id", gen.id).select().single();
        return json({ generation: saved, status: "done" });
      }
      if (["failed", "cancelled", "requires_action"].includes(st.status)) {
        await db.rpc("refund_generation", { p_generation: gen.id });
        return json({ status: "failed", error: `O vídeo não pôde ser gerado${st.error ? `: ${st.error}` : ""}. Os créditos foram devolvidos.` });
      }
      return json({ generation: gen, status: "processing" });
    } catch (e) {
      console.error(e);
      return json({ generation: gen, status: "processing" });
    }
  }

  return json({ error: "Ação inválida" }, 400);
});
