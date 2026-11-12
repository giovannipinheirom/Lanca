// Checkout de resposta direta (briefing de 12/11/2026, §3), no Stripe. Publicar com --no-verify-jwt: a compra
// começa na landing, sem login. Os preços (price_...) vêm de Administração > Pagamentos (provedor "stripe"):
//   plano "radar" (mensal; e o anual com meses = 12), plano "pro", pacote de 20 créditos e o kit (order bump).
// Ações:
//   { action: "create", interval: "month" | "year", bump, fbp?, fbc?, source_url? } -> { url }
//   { action: "session", session_id } -> { status, amount, currency, mode, trial, email }   (página /obrigado)
//   { action: "upgrade", session_id? } -> { ok }   Radar -> Pro com o cartão salvo, 1º mês com desconto
//   { action: "downsell", session_id? } -> { credits }   20 créditos com o cartão salvo (off-session)
// Sem session_id, upgrade e downsell usam o cliente Stripe de quem está logado.
// Segredos: STRIPE_SECRET_KEY, SITE_URL; opcionais STRIPE_PIX_ENABLED=true e STRIPE_COUPON_PRO_FIRST_MONTH.
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { adminClient, corsHeaders, getUser, json } from "../_shared/supabase.ts";
import { stripeApi } from "../_shared/stripe.ts";
import { checkoutForm, upgradeForm } from "../_shared/checkout.ts";
import { processSale } from "../_shared/payments.ts";
import { PLAN_PRO, PLAN_RADAR, PRICING, PRO_FIRST_MONTH_DISCOUNT_CENTS } from "../_shared/pricing.ts";

// deno-lint-ignore no-explicit-any
type Obj = any;

interface Prices { radarMonthly?: string; radarAnnual?: string; pro?: string; credits20?: string; kit?: string }

async function loadPrices(db: SupabaseClient): Promise<Prices> {
  const { data } = await db.from("payment_products").select("external_product_id, grant_type, grant_value, credits, months").eq("provider", "stripe").eq("active", true);
  const rows = (data ?? []) as { external_product_id: string; grant_type: string; grant_value: string | null; credits: number; months: number | null }[];
  const find = (f: (r: (typeof rows)[number]) => boolean) => rows.find(f)?.external_product_id;
  return {
    radarMonthly: find((r) => r.grant_type === "plan" && r.grant_value === PLAN_RADAR && !r.months),
    radarAnnual: find((r) => r.grant_type === "plan" && r.grant_value === PLAN_RADAR && r.months === 12),
    pro: find((r) => r.grant_type === "plan" && r.grant_value === PLAN_PRO && !r.months),
    credits20: find((r) => r.grant_type === "credits" && r.credits === PRICING.credits_20.credits),
    kit: find((r) => r.grant_type === "kit"),
  };
}

const site = () => (Deno.env.get("SITE_URL") ?? "").replace(/\/$/, "");

/** Cliente Stripe: da sessão recém-paga (até 3 h, página /obrigado) ou de quem está logado. */
async function resolveCustomer(req: Request, db: SupabaseClient, sessionId: unknown): Promise<{ customer: string; session?: Obj } | null> {
  if (typeof sessionId === "string" && /^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    const s = await stripeApi<Obj>(`checkout/sessions/${sessionId}`);
    if (s.status !== "complete" || !s.customer || Date.now() / 1000 - Number(s.created) > 3 * 3600) return null;
    return { customer: String(s.customer), session: s };
  }
  const user = await getUser(req);
  if (!user) return null;
  const { data } = await db.from("profiles").select("stripe_customer_id").eq("id", user.id).maybeSingle();
  return data?.stripe_customer_id ? { customer: data.stripe_customer_id } : null;
}

async function track(db: SupabaseClient, email: string | null | undefined, name: string, props: Record<string, unknown>) {
  if (!email) return;
  const { data } = await db.from("profiles").select("id").eq("email", email.trim().toLowerCase()).maybeSingle();
  await db.from("events").insert({ user_id: data?.id ?? null, name, props });
}

/** Cupom do 1º mês do Pro: o configurado, ou cria um fixo na primeira vez. */
async function proCoupon(): Promise<string> {
  const configured = Deno.env.get("STRIPE_COUPON_PRO_FIRST_MONTH");
  if (configured) return configured;
  const id = "lanca-pro-primeiro-mes";
  try {
    await stripeApi(`coupons/${id}`);
  } catch {
    await stripeApi("coupons", { method: "POST", form: { id, name: "Pro: 1º mês", amount_off: String(PRO_FIRST_MONTH_DISCOUNT_CENTS), currency: "brl", duration: "once" } });
  }
  return id;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const body = await req.json().catch(() => ({}));
  const db = adminClient();

  try {
    if (body.action === "create") {
      const prices = await loadPrices(db);
      const interval = body.interval === "year" ? "year" : "month";
      const planPrice = interval === "year" ? prices.radarAnnual : prices.radarMonthly;
      if (!planPrice) return json({ error: "Checkout ainda não configurado: cadastre o preço do Lança Radar em Administração > Pagamentos." }, 400);
      const user = await getUser(req);
      const form = checkoutForm({
        interval, planPrice, bumpPrice: body.bump ? prices.kit : null, trialDays: PRICING.radar.trial_days,
        successUrl: `${site()}/obrigado?session_id={CHECKOUT_SESSION_ID}`, cancelUrl: `${site()}/oferta`,
        email: user?.email ?? null, clientReferenceId: user?.id ?? null, pix: Deno.env.get("STRIPE_PIX_ENABLED") === "true",
        metadata: { fbp: body.fbp, fbc: body.fbc, source_url: typeof body.source_url === "string" ? body.source_url : null, kind: "radar", bump: body.bump ? "1" : "0" },
      });
      const s = await stripeApi<{ url: string }>("checkout/sessions", { method: "POST", form });
      return json({ url: s.url });
    }

    if (body.action === "session") {
      const id = String(body.session_id ?? "");
      if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return json({ error: "Sessão inválida" }, 400);
      const s = await stripeApi<Obj>(`checkout/sessions/${id}`);
      return json({
        status: s.status, mode: s.mode, amount: Number(s.amount_total ?? 0) / 100, currency: String(s.currency ?? "brl").toUpperCase(),
        // Mensal começa no trial (o bump, se houver, é cobrado agora mas a assinatura só paga depois)
        trial: s.mode === "subscription" && PRICING.radar.trial_days > 0, email: s.customer_details?.email ?? null,
      });
    }

    if (body.action === "upgrade") {
      const who = await resolveCustomer(req, db, body.session_id);
      if (!who) return json({ error: "Não encontramos a sua assinatura. Entre na sua conta e tente de novo." }, 400);
      const prices = await loadPrices(db);
      if (!prices.pro || !prices.radarMonthly) return json({ error: "O Pro ainda não está à venda no cartão. Fale com o suporte." }, 400);
      const subs = await stripeApi<{ data: Obj[] }>(`subscriptions?customer=${encodeURIComponent(who.customer)}&status=all&limit=10`);
      const sub = subs.data.find((x) => ["active", "trialing"].includes(x.status) && x.items?.data?.some((i: Obj) => i.price?.id === prices.radarMonthly));
      if (!sub) return json({ error: "O upgrade de 1 clique vale para a assinatura mensal do Radar. Assine o Pro pela página de planos." }, 400);
      const item = sub.items.data.find((i: Obj) => i.price?.id === prices.radarMonthly);
      const updated = await stripeApi<Obj>(`subscriptions/${sub.id}`, {
        method: "POST", idempotencyKey: `upgrade-${sub.id}`,
        form: upgradeForm({ itemId: item.id, proPrice: prices.pro, coupon: await proCoupon(), trialing: sub.status === "trialing" }),
      });
      if (!["active", "trialing"].includes(updated.status)) return json({ error: "O cartão salvo não passou. Tente outro cartão em Configurações > Plano." }, 402);
      const customer = await stripeApi<Obj>(`customers/${who.customer}`);
      const res = await processSale(db, "stripe", { action: "grant", event: "upgrade", email: customer.email, name: customer.name, productId: prices.pro, transaction: String(updated.latest_invoice ?? sub.id), customerId: who.customer }, { subscription: sub.id });
      if (res.status >= 500) return res;
      await track(db, customer.email, "upgrade_completed", { from: PLAN_RADAR, to: PLAN_PRO, subscription: sub.id });
      return json({ ok: true });
    }

    if (body.action === "downsell") {
      const who = await resolveCustomer(req, db, body.session_id);
      if (!who) return json({ error: "Não encontramos o seu cartão salvo. Entre na sua conta e compre em Configurações > Plano." }, 400);
      const prices = await loadPrices(db);
      if (!prices.credits20) return json({ error: "O pacote de créditos ainda não está à venda no cartão." }, 400);
      const price = await stripeApi<Obj>(`prices/${prices.credits20}`);
      const customer = await stripeApi<Obj>(`customers/${who.customer}`);
      // Cartão salvo: o padrão do cliente, o da assinatura ou o da compra que acabou de acontecer
      let pm = customer.invoice_settings?.default_payment_method ?? null;
      if (!pm) {
        const subs = await stripeApi<{ data: Obj[] }>(`subscriptions?customer=${encodeURIComponent(who.customer)}&limit=1`);
        pm = subs.data[0]?.default_payment_method ?? null;
      }
      if (!pm && who.session?.payment_intent) pm = (await stripeApi<Obj>(`payment_intents/${who.session.payment_intent}`)).payment_method;
      if (!pm) return json({ error: "Não há cartão salvo para cobrar. Compre os créditos em Configurações > Plano." }, 400);
      const pi = await stripeApi<Obj>("payment_intents", {
        method: "POST", idempotencyKey: `downsell-${who.customer}-${String(body.session_id ?? new Date().toISOString().slice(0, 10))}`,
        form: {
          amount: String(price.unit_amount), currency: String(price.currency ?? "brl"), customer: who.customer, payment_method: String(pm),
          off_session: "true", confirm: "true", "metadata[kind]": "downsell", "metadata[price]": prices.credits20,
        },
      });
      if (pi.status !== "succeeded") return json({ error: "O cartão salvo não passou." }, 402);
      const res = await processSale(db, "stripe", { action: "grant", event: "downsell", email: customer.email, name: customer.name, productId: prices.credits20, transaction: pi.id, customerId: who.customer }, { payment_intent: pi.id });
      if (res.status >= 500) return res;
      await track(db, customer.email, "downsell_completed", { credits: PRICING.credits_20.credits });
      return json({ credits: PRICING.credits_20.credits });
    }

    return json({ error: "Ação desconhecida" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Falha no checkout" }, 500);
  }
});
