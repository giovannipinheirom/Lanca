// Consultor (F5, portão G4): { offer_id, experiment_id, model } -> { decision, metrics, generation? }
// As métricas saem do código (_shared/economics.ts, o mesmo do app). Abaixo do mínimo de dados, a resposta é
// "coletar mais dados" sem chamar a IA e sem cobrar. Acima, cobra 1 crédito da ação "consultor".
import { adminClient, corsHeaders, getUser, json } from "../_shared/supabase.ts";
import { AiError } from "../_shared/ai.ts";
import { errorResponse, runTextGeneration } from "../_shared/runner.ts";
import { loadOffer } from "../_shared/offerContext.ts";
import { computeMetrics, factLines, metricsByAd, type EconomicsParams, type MetricRow } from "../_shared/economics.ts";
import { advisePrompt, cleanAdvice } from "../_shared/method.ts";

const brl = (v: number | null | undefined) => (v == null ? "—" : `R$ ${v.toFixed(2).replace(".", ",")}`);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const db = adminClient();
  const offer = await loadOffer(db, user.id, body.offer_id);
  if (!offer) return json({ error: "Oferta não encontrada" }, 404);
  const { data: exp } = await db.from("experiments").select("*").eq("id", String(body.experiment_id ?? ""))
    .eq("offer_id", offer.id).eq("user_id", user.id).maybeSingle();
  if (!exp) return json({ error: "Teste não encontrado" }, 404);
  const { data: rows } = await db.from("experiment_metrics")
    .select("fonte, data, anuncio, gasto, impressoes, cliques, checkouts, vendas, receita").eq("experiment_id", exp.id);
  const metricRows = (rows ?? []).map((r) => ({ ...r, gasto: Number(r.gasto), receita: Number(r.receita) })) as MetricRow[];
  const params = (offer.economics ?? {}) as EconomicsParams;
  const metrics = computeMetrics(metricRows, params);

  try {
    if (!metrics.dados_suficientes) {
      const { data: decision, error } = await db.from("decisions").insert({
        offer_id: offer.id, experiment_id: exp.id, user_id: user.id, decisao: "coletar_dados", confianca: 0, origem: "consultor",
        motivo: `Ainda não há dados para decidir: ${metrics.vendas} de ${metrics.min_vendas} vendas e ${brl(metrics.gasto)} de ${brl(metrics.min_gasto)} de gasto mínimo.`,
        acao: "Manter o teste rodando até atingir o mínimo de vendas ou de gasto definido nos parâmetros da oferta.",
        por_que_nao: "Sem dados suficientes, qualquer decisão seria palpite.",
        fatos: factLines(metrics), metricas: metrics,
      }).select().single();
      if (error) throw new Error(error.message);
      return json({ decision, metrics });
    }

    const ads = metricsByAd(metricRows, params).slice(0, 10).map((a) =>
      `- ${a.anuncio}: gasto ${brl(a.gasto)}, CTR ${a.ctr == null ? "—" : `${(a.ctr * 100).toFixed(2)}%`}, ${a.vendas} vendas, CPA ${brl(a.cpa)}`);
    const { data: hyps } = await db.from("hypotheses").select("angulo, hipotese, refutada_se").eq("offer_id", offer.id).eq("status", "aberta").limit(10);
    const p = advisePrompt({
      experimento: `${exp.nome} (desde ${exp.inicio}${exp.orcamento ? `, orçamento ${brl(Number(exp.orcamento))}` : ""})`,
      fatos: factLines(metrics),
      porAnuncio: ads,
      params: JSON.stringify({ ...params, min_gasto: metrics.min_gasto, min_vendas: metrics.min_vendas }),
      hipoteses: (hyps ?? []).map((h) => `- ${h.angulo ? `[${h.angulo}] ` : ""}${h.hipotese}${h.refutada_se ? ` (refutada se: ${h.refutada_se})` : ""}`),
    });
    return await runTextGeneration({
      userId: user.id,
      tool: "consultor",
      title: `Consultor · ${offer.nome}`,
      modelId: String(body.model ?? ""),
      system: p.system,
      user: p.user,
      offer: { id: offer.id },
      finish: (raw) => {
        const a = cleanAdvice(raw);
        if (!a.motivo) throw new AiError("O consultor não devolveu a decisão. Tente de novo.");
        return { title: `Consultor · ${offer.nome}`, content: { kind: "consultor", conselho: a, metricas: metrics } };
      },
      onSaved: async (db2, gen) => {
        const a = (gen.content as { conselho: ReturnType<typeof cleanAdvice> }).conselho;
        const { data: decision, error } = await db2.from("decisions").insert({
          offer_id: offer.id, experiment_id: exp.id, user_id: user.id, origem: "consultor", generation_id: gen.id,
          decisao: a.decisao, motivo: a.motivo, acao: a.acao, confianca: a.confianca, por_que_nao: a.por_que_nao,
          fatos: [...factLines(metrics), ...a.fatos], hipoteses: a.hipoteses, metricas: metrics,
        }).select().single();
        if (error) throw new Error(error.message);
        return { decision, metrics };
      },
    });
  } catch (e) {
    return errorResponse(e, "O consultor não conseguiu responder. Tente de novo.");
  }
});
