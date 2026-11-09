// Influencer IA (Fase 7):
// { action: "create", model, name, niche, bio, age, gender, appearance, mode, refs: string[] } -> { influencer }   (sem custo; gera o DNA)
// { action: "photo", model, influencer_id, tag, style, instructions?, product? } -> { generation }   (cobra 1 geração de Influencer IA; a foto entra na galeria)
// { action: "clone", influencer_id } -> { influencer }   (copia um influencer pronto da plataforma; sem custo)
import { adminClient, canonicalStorageUrl, corsHeaders, getUser, json, resolveApiKey } from "../_shared/supabase.ts";
import { AiError, generateJson, getModel, type InputImage } from "../_shared/ai.ts";
import { errorResponse, fetchAllowedImage, requireAccess, requireFaceConsent, runImageGeneration } from "../_shared/runner.ts";
import { cleanIdentity, DNA_SYSTEM, dnaUser, photoPrompt, SHOT_TYPES } from "../_shared/influencer.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const db = adminClient();

  if (body.action === "create") {
    const identity = cleanIdentity(body);
    if (!identity.name) return json({ error: "Dê um nome ao influencer" }, 400);
    const refs = (Array.isArray(body.refs) ? body.refs : []).map(canonicalStorageUrl).filter(Boolean).slice(0, 4) as string[];
    if (identity.mode !== "describe" && !refs.length) return json({ error: "Envie pelo menos uma foto de referência" }, 400);
    if (refs.length) { try { await requireFaceConsent(db, user.id); } catch (e) { return errorResponse(e, "Consentimento pendente"); } }
    if (identity.mode === "describe" && !identity.appearance) return json({ error: "Descreva a aparência do influencer" }, 400);
    try {
      await requireAccess(db, user.id, "influencer");
      const images: InputImage[] = await Promise.all(refs.map((u: string) => fetchAllowedImage(u)));
      const model = getModel(String(body.model ?? ""), "gemini-flash");
      const apiKey = await resolveApiKey(user.id, model.provider);
      const dna = await generateJson<Record<string, unknown>>({ model, apiKey, system: DNA_SYSTEM, user: dnaUser(identity, refs.length), images });
      if (!dna.descricao_visual) throw new AiError("A IA não conseguiu montar o DNA do avatar. Tente de novo.");
      const { data, error } = await db.from("influencers").insert({
        user_id: user.id, name: identity.name, niche: identity.niche, bio: identity.bio, age: identity.age, gender: identity.gender,
        appearance: identity.appearance, dna, refs,
      }).select().single();
      if (error) throw new Error(error.message);
      return json({ influencer: data });
    } catch (e) {
      return errorResponse(e, "Não foi possível criar o influencer. Tente de novo.");
    }
  }

  if (body.action === "photo") {
    const { data: inf } = await db.from("influencers").select("*").eq("id", String(body.influencer_id ?? "")).eq("user_id", user.id).maybeSingle();
    if (!inf) return json({ error: "Influencer não encontrado" }, 404);
    const tag = SHOT_TYPES[body.tag] ? String(body.tag) : "rosto";
    const product: InputImage | null = body.product?.data ? { mime: String(body.product.mime), data: String(body.product.data) } : null;
    const instructions = String(body.instructions ?? "").trim().slice(0, 1000);

    return runImageGeneration({
      offer: { id: body.offer_id, hypothesis: body.hypothesis },
      userId: user.id,
      tool: "influencer",
      title: `${inf.name} · ${SHOT_TYPES[tag].label}`,
      modelId: String(body.model ?? ""),
      aspect: SHOT_TYPES[tag].aspect,
      prepare: async () => {
        // Referências: fotos enviadas pelo cliente + as primeiras fotos geradas (mantêm o mesmo rosto)
        const photos = (inf.photos as { url: string; tag: string }[]) ?? [];
        const faces = photos.filter((p) => p.tag === "rosto").slice(0, 2).map((p) => p.url);
        const urls = [...(inf.refs as string[]).slice(0, 2), ...faces, ...photos.map((p) => p.url)].filter((u, i, a) => a.indexOf(u) === i).slice(0, 3);
        const images = await Promise.all(urls.map((u) => fetchAllowedImage(u)));
        if (product) images.push(product);
        return {
          prompt: photoPrompt(inf.dna, { tag, style: String(body.style ?? "natural"), instructions, hasRefs: urls.length > 0, hasProduct: !!product, niche: inf.niche }),
          images,
        };
      },
      content: { influencer_id: inf.id, tag },
      onSaved: async (db2, gen) => {
        // Lê de novo para não perder fotos geradas em paralelo
        const { data: cur } = await db2.from("influencers").select("photos, cover_url").eq("id", inf.id).single();
        const photos = [...((cur?.photos as unknown[]) ?? []), { url: gen.file_url, tag, generation_id: gen.id }];
        await db2.from("influencers").update({ photos, cover_url: cur?.cover_url ?? gen.file_url, updated_at: new Date().toISOString() }).eq("id", inf.id);
      },
    });
  }

  if (body.action === "clone") {
    const { data: src } = await db.from("influencers").select("*").eq("id", String(body.influencer_id ?? "")).eq("public", true).maybeSingle();
    if (!src) return json({ error: "Influencer não encontrado" }, 404);
    try {
      await requireAccess(db, user.id, "influencer");
      const { data, error } = await db.from("influencers").insert({
        user_id: user.id, name: src.name, niche: src.niche, bio: src.bio, age: src.age, gender: src.gender, appearance: src.appearance,
        dna: src.dna, refs: src.refs, photos: src.photos, cover_url: src.cover_url,
      }).select().single();
      if (error) throw new Error(error.message);
      return json({ influencer: data });
    } catch (e) {
      return errorResponse(e, "Não foi possível usar este influencer.");
    }
  }

  return json({ error: "Ação inválida" }, 400);
});
