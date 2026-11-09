// Robô de Copy (Fase 4), em duas etapas:
// { action: "angles", brief, model, exclude?: string[] } -> { angles }   (sem custo; "A Matriz")
// { action: "write", brief, model, angle, previous?: { main, feedback } } -> { generation }   (cobra 1 geração de Copies)
import { adminClient, corsHeaders, getUser, json, resolveApiKey } from "../_shared/supabase.ts";
import { AiError, generateJson, getModel } from "../_shared/ai.ts";
import { errorResponse, requireAccess, runTextGeneration } from "../_shared/runner.ts";
import {
  anglesPrompt, cleanAngles, cleanBrief, cleanResult, copyPrompt, copywriterName, typeLabel, type CopyAngle, type CopyBrief,
} from "../_shared/copies.ts";

function validBrief(b: CopyBrief) {
  if (!b.product || !b.avatar || !b.pain || !b.promise) return "Preencha produto, avatar, dor e resultado prometido no briefing.";
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const brief = cleanBrief(body.brief ?? {});
  const invalid = validBrief(brief);
  if (invalid) return json({ error: invalid }, 400);
  const modelId = String(body.model ?? "");

  if (body.action === "angles") {
    try {
      await requireAccess(adminClient(), user.id, "copies");
      const model = getModel(modelId, "gemini-flash");
      const apiKey = await resolveApiKey(user.id, model.provider);
      const exclude = Array.isArray(body.exclude) ? body.exclude.map(String).slice(0, 20) : [];
      const { system, user: prompt } = anglesPrompt(brief, exclude);
      const angles = cleanAngles(await generateJson({ model, apiKey, system, user: prompt }));
      if (!angles.length) throw new AiError("A IA não devolveu ângulos. Tente de novo.");
      return json({ angles });
    } catch (e) {
      return errorResponse(e, "Não foi possível encontrar os ângulos. Tente de novo.");
    }
  }

  if (body.action === "write") {
    const a = body.angle ?? {};
    const angle: CopyAngle = {
      title: String(a.title ?? "").slice(0, 200), tags: [], description: String(a.description ?? "").slice(0, 1000),
      tension: String(a.tension ?? "").slice(0, 500), promise: String(a.promise ?? "").slice(0, 500), avoid: String(a.avoid ?? "").slice(0, 500),
    };
    if (!angle.title) return json({ error: "Escolha um ângulo para a copy" }, 400);
    const previous = body.previous?.main && body.previous?.feedback
      ? { main: String(body.previous.main).slice(0, 20000), feedback: String(body.previous.feedback).slice(0, 1000) }
      : undefined;
    const { system, user: prompt } = copyPrompt(brief, angle, previous);
    return runTextGeneration({
      offer: { id: body.offer_id, hypothesis: body.hypothesis },
      userId: user.id,
      tool: "copies",
      title: `${typeLabel(brief)} · ${angle.title}`,
      modelId,
      system,
      user: prompt,
      finish: (raw) => {
        const result = cleanResult(raw);
        if (!result.main) throw new AiError("A IA não devolveu a copy. Tente de novo.");
        return {
          title: result.title,
          content: { ...result, brief, angle, copywriter: copywriterName(brief), type_label: typeLabel(brief), feedback: previous?.feedback ?? null },
        };
      },
    });
  }

  return json({ error: "Ação inválida" }, 400);
});
