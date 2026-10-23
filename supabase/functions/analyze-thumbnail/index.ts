// "Extraindo DNA visual da capa": descreve o estilo de uma thumbnail de referência.
// { reference?: InputImage, reference_url?: string, model?: string } -> { dna }
// Não gasta créditos; exige acesso às Thumbnails.
import { adminClient, corsHeaders, getUser, json, resolveApiKey } from "../_shared/supabase.ts";
import { generateJson, getModel, type InputImage } from "../_shared/ai.ts";
import { DNA_SYSTEM, type ThumbDna } from "../_shared/thumbsFotos.ts";
import { errorResponse, fetchAllowedImage, requireAccess } from "../_shared/runner.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const b = await req.json().catch(() => ({}));

  try {
    await requireAccess(adminClient(), user.id, "thumbnails");
    let image: InputImage | null = b.reference ?? null;
    if (!image && typeof b.reference_url === "string") image = await fetchAllowedImage(b.reference_url);
    if (!image) return json({ error: "Envie a thumbnail ou cole o link do vídeo" }, 400);

    // Análise de imagem usa um modelo de texto multimodal
    const model = getModel(String(b.model ?? ""), "gemini-flash");
    const textModel = model.apiModel.includes("image") ? getModel("gemini-flash", "gemini-flash") : model;
    const apiKey = await resolveApiKey(user.id, textModel.provider);
    const dna = await generateJson<ThumbDna>({ model: textModel, apiKey, system: DNA_SYSTEM, user: "Analise esta thumbnail.", images: [image] });
    return json({
      dna: {
        resumo: String(dna.resumo ?? ""),
        layout: String(dna.layout ?? ""),
        cores: Array.isArray(dna.cores) ? dna.cores.map(String).slice(0, 8) : [],
        tipografia: String(dna.tipografia ?? ""),
        emocao: String(dna.emocao ?? ""),
        elementos: Array.isArray(dna.elementos) ? dna.elementos.map(String).slice(0, 10) : [],
      },
    });
  } catch (e) {
    return errorResponse(e, "Não foi possível analisar a capa. Tente de novo.");
  }
});
