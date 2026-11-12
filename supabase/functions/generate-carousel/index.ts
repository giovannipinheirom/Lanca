// Carrosséis (Fase 6):
// { action: "script", model, topic, copy?, template, count, tone?, cta?, author? } -> { script }   (cobra 1 geração de Carrosséis)
// { action: "caption", model, slides: [{ title, body }], tone?, cta? } -> { caption }   (cobra o custo de ação extra da ferramenta)
// { action: "image", model, prompt, aspect, kind? } -> { generation }   (geração de Carrosséis ou Slides cobrando o custo de ação extra)
// Slides (Fase 8) usam o mesmo motor: kind: "slides" no script troca o prompt (com notas do apresentador) e cobra a ferramenta Slides.
import { attachOffer, offerContext } from "../_shared/offerContext.ts";
import { adminClient, corsHeaders, getUser, json, resolveApiKey } from "../_shared/supabase.ts";
import { AiError, generateJson, generateText, getModel, type Aspect, modelFor } from "../_shared/ai.ts";
import { ERRORS, errorResponse, extraCost, runImageGeneration } from "../_shared/runner.ts";
import { captionPrompt, cleanScript, cleanScriptInput, imagePrompt, scriptPrompt, slidesPrompt } from "../_shared/carrosseis.ts";

ERRORS.EDIT_NEEDS_ACCESS = [403, "A Legenda IA avulsa faz parte do acesso completo aos Carrosséis. A legenda que vem com o roteiro continua disponível."];

const ASPECTS: Aspect[] = ["1:1", "4:5", "9:16", "16:9"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const db = adminClient();
  const modelId = String(body.model ?? "");

  if (body.action === "script") {
    const input = cleanScriptInput(body);
    const slides = input.kind === "slides";
    if (!input.topic && !input.copy) return json({ error: slides ? "Escreva o tema ou cole o material da apresentação." : "Escreva o tema ou cole uma copy para o carrossel." }, 400);
    const { data: gen, error: startErr } = await db.rpc("start_generation", {
      p_user: user.id, p_tool: slides ? "slides" : "carrosseis", p_title: (input.topic || (slides ? "Apresentação" : "Carrossel")).slice(0, 120), p_kind: slides ? "slides" : "carousel",
    });
    if (startErr) return errorResponse(new Error(startErr.message), "Não foi possível iniciar a geração");
    try {
      const model = modelFor(modelId, "gemini-flash", "text", gen.mode);
      const apiKey = await resolveApiKey(user.id, model.provider);
      const p = slides ? slidesPrompt(input) : scriptPrompt(input);
      const offer = await attachOffer(db, gen.id, user.id, body.offer_id, body.hypothesis);
      const userPrompt = offer ? `${await offerContext(db, user.id, offer)}\n\n---\n\n${p.user}` : p.user;
      const script = cleanScript(await generateJson({ model, apiKey, system: p.system, user: userPrompt }), input.count);
      if (script.slides.length < 2) throw new AiError("A IA não devolveu os slides. Tente de novo.");
      await db.from("generations").update({
        title: (script.title || input.topic || "Carrossel").slice(0, 120),
        content: { ...script, template: input.template, model: modelId },
      }).eq("id", gen.id);
      return json({ script });
    } catch (e) {
      await db.rpc("refund_generation", { p_generation: gen.id });
      return errorResponse(e, "Falha ao criar o roteiro. Tente de novo.");
    }
  }

  if (body.action === "caption") {
    const slides = (Array.isArray(body.slides) ? body.slides : []).slice(0, 12)
      // deno-lint-ignore no-explicit-any
      .map((s: any) => ({ title: String(s.title ?? "").slice(0, 200), body: String(s.body ?? "").slice(0, 600) }))
      .filter((s: { title: string; body: string }) => s.title || s.body);
    if (!slides.length) return json({ error: "O carrossel ainda não tem texto para a legenda." }, 400);
    const { data: charged, error: chargeErr } = await db.rpc("charge_tool_credits", {
      p_user: user.id, p_tool: "carrosseis", p_cost: await extraCost(db, "carrosseis"), p_reason: "Legenda IA: Carrosséis",
    });
    if (chargeErr) return errorResponse(new Error(chargeErr.message), "Não foi possível gerar a legenda");
    try {
      const model = getModel(modelId, "gemini-flash");
      const apiKey = await resolveApiKey(user.id, model.provider);
      const p = captionPrompt(slides, String(body.tone ?? "").slice(0, 60), String(body.cta ?? "").slice(0, 300));
      const caption = await generateText({ model, apiKey, system: p.system, messages: [{ role: "user", content: p.user }], fast: true });
      return json({ caption: caption.replace(/\*\*/g, "") });
    } catch (e) {
      if (charged > 0) await db.rpc("grant_credits", { p_user: user.id, p_amount: charged, p_reason: "Estorno de legenda", p_ref: "carrosseis" });
      return errorResponse(e, "Falha ao gerar a legenda. Tente de novo.");
    }
  }

  if (body.action === "image") {
    const prompt = String(body.prompt ?? "").trim().slice(0, 1500);
    if (prompt.length < 3) return json({ error: "Descreva a imagem" }, 400);
    const aspect = ASPECTS.includes(body.aspect) ? body.aspect as Aspect : "4:5";
    // Imagem cobra o custo de ação extra da ferramenta (o custo da geração é o do roteiro)
    const tool = body.kind === "slides" ? "slides" : "carrosseis";
    return runImageGeneration({
      offer: { id: body.offer_id, hypothesis: body.hypothesis },
      cost: await extraCost(db, tool),
      userId: user.id,
      tool,
      title: prompt.slice(0, 80),
      modelId,
      aspect,
      prepare: () => Promise.resolve({ prompt: imagePrompt(prompt), images: [] }),
      content: { source: "carousel-image" },
    });
  }

  return json({ error: "Ação inválida" }, 400);
});
