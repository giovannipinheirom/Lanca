// Análise da oferta de referência (F4, portão G1): { offer_id, model, material?, foco? } -> { generation }
// Cobra 1 crédito da ação "analise" (start_generation); o resultado fica em generations com offer_id.
import { adminClient, corsHeaders, getUser, json } from "../_shared/supabase.ts";
import { AiError } from "../_shared/ai.ts";
import { runTextGeneration } from "../_shared/runner.ts";
import { loadOffer } from "../_shared/offerContext.ts";
import { analysisPrompt, cleanAnalysis } from "../_shared/method.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const offer = await loadOffer(adminClient(), user.id, body.offer_id);
  if (!offer) return json({ error: "Oferta não encontrada" }, 404);
  const material = String(body.material ?? "").trim().slice(0, 20000);
  if (!offer.radar_ref && material.length < 40) {
    return json({ error: "Cole o material da oferta de referência (anúncios, página, checkout) para a análise." }, 400);
  }
  const p = analysisPrompt({ nome: offer.nome, radar: offer.radar_ref, material, foco: String(body.foco ?? "").trim().slice(0, 500) });
  return runTextGeneration({
    userId: user.id,
    tool: "analise",
    title: `Análise · ${offer.nome}`,
    modelId: String(body.model ?? ""),
    system: p.system,
    user: p.user,
    offer: { id: offer.id },
    finish: (raw) => {
      const a = cleanAnalysis(raw);
      if (!a.resumo && !a.fatos.length) throw new AiError("A IA não devolveu a análise. Tente de novo.");
      return { title: `Análise · ${offer.nome}`, content: { kind: "analise", analise: a, material_chars: material.length } };
    },
  });
});
