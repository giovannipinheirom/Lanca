// Geração de imagem das Thumbnails e do Fotos Pro (uma imagem por chamada).
//
// Thumbnails: { tool: "thumbnails", model, title, subtitle?, highlight?, topic?, instructions?,
//               reference?, reference_url?, dna?, person?, variation }
// Fotos Pro:  { tool: "fotos", model, aspect, people[], template_id?, expression?, angle?, lens?,
//               lighting?, scene?, instructions?, variation }
import { adminClient, corsHeaders, getUser, json } from "../_shared/supabase.ts";
import type { Aspect, InputImage } from "../_shared/ai.ts";
import { buildPhotoPrompt, buildThumbPrompt, type ThumbDna } from "../_shared/thumbsFotos.ts";
import { errorResponse, fetchAllowedImage, requireFaceConsent, runImageGeneration } from "../_shared/runner.ts";

const PHOTO_ASPECTS: Aspect[] = ["4:5", "1:1", "9:16"];
const str = (v: unknown, max = 300) => (typeof v === "string" ? v.slice(0, max) : undefined);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  // deno-lint-ignore no-explicit-any
  const b: any = await req.json().catch(() => ({}));
  const variation = Number(b.variation) || 0;

  if (b.tool === "thumbnails") {
    const title = str(b.title, 80)?.trim();
    if (!title) return json({ error: "Escreva o título principal" }, 400);
    const person: InputImage | null = b.person ?? null;
    const hasReference = !!(b.reference || b.reference_url);
    return runImageGeneration({
      offer: { id: b.offer_id, hypothesis: b.hypothesis },
      userId: user.id,
      tool: "thumbnails",
      title,
      modelId: str(b.model, 40) ?? "nano-banana-2",
      aspect: "16:9",
      content: { title, subtitle: str(b.subtitle), highlight: str(b.highlight), source: str(b.reference_url) ?? null },
      async prepare() {
        const images: InputImage[] = [];
        if (b.reference_url) images.push(await fetchAllowedImage(b.reference_url));
        else if (b.reference) images.push(b.reference);
        if (person) images.push(person);
        const prompt = buildThumbPrompt({
          hasReference,
          dna: (b.dna as ThumbDna) ?? null,
          hasPerson: !!person,
          title,
          subtitle: str(b.subtitle, 80),
          highlight: str(b.highlight, 30),
          topic: str(b.topic, 400),
          instructions: str(b.instructions, 600),
          variation,
        });
        return { prompt, images };
      },
    });
  }

  if (b.tool === "fotos") {
    const people: InputImage[] = (b.people ?? []).slice(0, 4);
    if (!people.length) return json({ error: "Envie pelo menos uma foto sua" }, 400);
    try { await requireFaceConsent(adminClient(), user.id); } catch (e) { return errorResponse(e, "Consentimento pendente"); }
    const aspect: Aspect = PHOTO_ASPECTS.includes(b.aspect) ? b.aspect : "4:5";
    return runImageGeneration({
      offer: { id: b.offer_id, hypothesis: b.hypothesis },
      userId: user.id,
      tool: "fotos",
      title: str(b.title, 120) ?? "Foto profissional",
      modelId: str(b.model, 40) ?? "nano-banana-2",
      aspect,
      content: { template_id: b.template_id ?? null, expression: str(b.expression), angle: str(b.angle), lens: str(b.lens), lighting: str(b.lighting), scene: str(b.scene) },
      async prepare(db) {
        const images = [...people];
        let style = null;
        if (b.template_id) {
          const { data: t } = await db.from("templates").select("name, description, prompt, image_url").eq("id", b.template_id).single();
          if (t) {
            style = { name: t.name, description: t.description ?? "", prompt: t.prompt ?? "" };
            images.push(await fetchAllowedImage(t.image_url));
            if (variation === 0) await db.rpc("bump_template_use", { p_template: b.template_id });
          }
        }
        const prompt = buildPhotoPrompt({
          peopleCount: people.length,
          style,
          hasStyleImage: !!style,
          expression: str(b.expression, 60),
          angle: str(b.angle, 60),
          lens: str(b.lens, 60),
          lighting: str(b.lighting, 60),
          scene: str(b.scene, 80),
          instructions: str(b.instructions, 600),
          aspect,
          variation,
        });
        return { prompt, images };
      },
    });
  }

  return json({ error: "Ferramenta inválida" }, 400);
});
