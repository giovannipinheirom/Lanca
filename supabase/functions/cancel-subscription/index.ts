// Cancelar em 1 clique (briefing de 12/11/2026, §4): marca as assinaturas do cliente no Stripe para terminarem no
// fim do período pago (cancel_at_period_end) e devolve até quando o acesso continua. Sem e-mail nem WhatsApp.
// { reason? } -> { access_until }
import { adminClient, corsHeaders, getUser, json } from "../_shared/supabase.ts";
import { stripeApi } from "../_shared/stripe.ts";

// deno-lint-ignore no-explicit-any
type Obj = any;

/** Fim do período pago: o campo saiu da assinatura e foi para os itens na API de 2025. */
const periodEnd = (s: Obj): number => Number(s.current_period_end ?? Math.max(0, ...(s.items?.data ?? []).map((i: Obj) => Number(i.current_period_end ?? 0))));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const db = adminClient();
  const { data: p } = await db.from("profiles").select("stripe_customer_id, plan_paid_until").eq("id", user.id).maybeSingle();
  if (!p?.stripe_customer_id) {
    return json({ error: "Sua assinatura não é no cartão pelo app. Compras pela Hotmart, Kiwify ou Ticto são canceladas na própria plataforma." }, 400);
  }
  try {
    const subs = await stripeApi<{ data: Obj[] }>(`subscriptions?customer=${encodeURIComponent(p.stripe_customer_id)}&status=all&limit=20`);
    const live = subs.data.filter((s) => ["active", "trialing", "past_due"].includes(s.status));
    if (!live.length) return json({ error: "Nenhuma assinatura ativa para cancelar." }, 400);
    let until = 0;
    for (const s of live) {
      // Já marcada (clique repetido): não chama de novo
      const updated = s.cancel_at_period_end ? s : await stripeApi<Obj>(`subscriptions/${s.id}`, { method: "POST", form: { cancel_at_period_end: "true" } });
      until = Math.max(until, periodEnd(updated), Number(updated.trial_end ?? 0));
    }
    const accessUntil = until ? new Date(until * 1000).toISOString() : null;
    await db.from("profiles").update({ plan_cancel_at: accessUntil }).eq("id", user.id);
    const body = await req.json().catch(() => ({}));
    const reason = typeof body.reason === "string" ? body.reason.slice(0, 120) : null;
    await db.from("events").insert({ user_id: user.id, name: "cancel_requested", props: { reason, access_until: accessUntil } });
    return json({ access_until: accessUntil });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Não foi possível cancelar agora. Tente de novo." }, 500);
  }
});
