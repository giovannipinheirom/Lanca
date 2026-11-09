// Portal do cliente do Stripe (plano, seção 8): o cliente troca o cartão, vê as faturas ou cancela sozinho.
// { return_url } -> { url }
import { adminClient, corsHeaders, getUser, json } from "../_shared/supabase.ts";
import { stripeApi } from "../_shared/stripe.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const { data: p } = await adminClient().from("profiles").select("stripe_customer_id").eq("id", user.id).maybeSingle();
  if (!p?.stripe_customer_id) return json({ error: "Você não tem assinatura no cartão. Compras pela Hotmart, Kiwify ou Ticto são gerenciadas nelas." }, 400);
  const returnUrl = typeof body.return_url === "string" && /^https?:\/\//.test(body.return_url) ? body.return_url : (Deno.env.get("SITE_URL") ?? "");
  try {
    const s = await stripeApi<{ url: string }>("billing_portal/sessions", { method: "POST", form: { customer: p.stripe_customer_id, ...(returnUrl ? { return_url: returnUrl } : {}) } });
    return json({ url: s.url });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Não foi possível abrir o portal" }, 500);
  }
});
