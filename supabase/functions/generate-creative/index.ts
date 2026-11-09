// Gera UM criativo por chamada. O navegador controla o lote (fila, pausar, retomar)
// chamando esta função uma vez por item.
import { corsHeaders, getUser, json } from "../_shared/supabase.ts";
import type { Aspect, InputImage } from "../_shared/ai.ts";
import { buildCreativePrompt, type CreativeMode } from "../_shared/criativos.ts";
import { fetchAllowedImage, runImageGeneration } from "../_shared/runner.ts";

interface Body {
  offer_id?: string;
  hypothesis?: unknown;
  mode: CreativeMode;
  model: string;
  aspect: Aspect;
  headline: string;
  subheadline?: string;
  people?: InputImage[];
  product?: InputImage | null;
  logo?: InputImage | null;
  reference?: InputImage | null; // imagem enviada pelo usuário (Clonar)
  reference_url?: string | null; // imagem já salva no Storage (criativo a editar)
  template_id?: string | null;
  elements?: string[];
  variation?: number;
  instructions?: string;
  batch_id?: string;
}

const ASPECTS: Aspect[] = ["1:1", "4:5", "9:16", "16:9"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);

  const b: Body = await req.json().catch(() => ({}));
  if (!b.headline?.trim() && b.mode !== "edit") return json({ error: "Escreva o título do criativo" }, 400);
  const aspect = ASPECTS.includes(b.aspect) ? b.aspect : "4:5";
  const people = (b.people ?? []).slice(0, 4);

  return runImageGeneration({
    offer: { id: b.offer_id, hypothesis: b.hypothesis },
    userId: user.id,
    tool: "criativos",
    title: b.mode === "edit" ? "Criativo editado" : b.headline.trim(),
    modelId: b.model,
    aspect,
    content: {
      mode: b.mode, headline: b.headline, subheadline: b.subheadline, elements: b.elements ?? [],
      template_id: b.template_id ?? null, batch_id: b.batch_id ?? null,
    },
    async prepare(db) {
      // Ordem das imagens = ordem descrita no prompt: referência, pessoas, produto, logo
      const images: InputImage[] = [];
      let templatePrompt: string | undefined;
      if (b.template_id) {
        const { data: t } = await db.from("templates").select("image_url, prompt").eq("id", b.template_id).single();
        if (t) {
          images.push(await fetchAllowedImage(t.image_url));
          templatePrompt = t.prompt || undefined;
          await db.rpc("bump_template_use", { p_template: b.template_id });
        }
      } else if (b.reference_url) {
        images.push(await fetchAllowedImage(b.reference_url));
      } else if (b.reference) {
        images.push(b.reference);
      }
      if (b.mode !== "edit") {
        images.push(...people);
        if (b.product) images.push(b.product);
        if (b.logo) images.push(b.logo);
      }
      const prompt = buildCreativePrompt({
        mode: b.mode,
        aspect,
        headline: b.headline ?? "",
        subheadline: b.subheadline ?? "",
        hasPeople: people.length > 0,
        hasProduct: !!b.product,
        hasLogo: !!b.logo,
        elements: b.elements ?? [],
        variation: b.variation ?? 0,
        instructions: b.instructions,
        templatePrompt,
      });
      return { prompt, images };
    },
  });
});
