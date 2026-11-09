// Modelagem da oferta própria + Offer Gate (F4, portão G2): { offer_id, model, instrucoes? } -> { generation }
// Usa o DNA (vem no contexto da oferta) e a última análise. Cobra 1 crédito da ação "modelagem".
import { adminClient, corsHeaders, getUser, json } from "../_shared/supabase.ts";
import { AiError } from "../_shared/ai.ts";
import { runTextGeneration } from "../_shared/runner.ts";
import { loadOffer } from "../_shared/offerContext.ts";
import { buildPrompt, cleanBuild } from "../_shared/method.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const db = adminClient();
  const offer = await loadOffer(db, user.id, body.offer_id);
  if (!offer) return json({ error: "Oferta não encontrada" }, 404);
  const { data: last } = await db.from("generations").select("content").eq("offer_id", offer.id).eq("tool_id", "analise")
    .eq("hidden", false).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const analysis = (last?.content as Record<string, unknown> | null)?.analise as Record<string, unknown> | undefined;
  const p = buildPrompt({ analysis: analysis ?? null, instrucoes: String(body.instrucoes ?? "").trim().slice(0, 1000) });
  return runTextGeneration({
    userId: user.id,
    tool: "modelagem",
    title: `Modelagem · ${offer.nome}`,
    modelId: String(body.model ?? ""),
    system: p.system,
    user: p.user,
    offer: { id: offer.id },
    finish: (raw) => {
      const m = cleanBuild(raw);
      if (!m.promessa) throw new AiError("A IA não devolveu a oferta modelada. Tente de novo.");
      return { title: `Modelagem · ${offer.nome}`, content: { kind: "modelagem", modelagem: m } };
    },
  });
});
