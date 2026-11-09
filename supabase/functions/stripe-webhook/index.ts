// Webhook do Stripe (plano, seção 8). Publicar com --no-verify-jwt; cadastrar no Stripe o endereço
//   https://<projeto>.supabase.co/functions/v1/stripe-webhook
// com os eventos checkout.session.completed, invoice.paid, customer.subscription.deleted e charge.refunded.
// Cada preço do Stripe (price_...) é um produto em Administração > Pagamentos (provedor "stripe"); o plano anual no
// Pix é um preço de pagamento único com "meses = 12".
import { adminClient, corsHeaders, json } from "../_shared/supabase.ts";
import { processSale, type Sale } from "../_shared/payments.ts";
import { priceOf, stripeApi, verifyStripeSignature } from "../_shared/stripe.ts";

// deno-lint-ignore no-explicit-any
type Obj = any;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const raw = await req.text();
  if (!secret || !(await verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret))) {
    return json({ error: "Assinatura inválida" }, 400);
  }
  const event = JSON.parse(raw) as { id: string; type: string; data: { object: Obj } };
  const o = event.data.object;
  const db = adminClient();
  const sales: Sale[] = [];

  try {
    if (event.type === "checkout.session.completed") {
      // Compra nova: assinatura (cartão), recarga ou plano anual (Pix). Pix pendente não libera nada ainda.
      if (o.payment_status !== "paid" && o.payment_status !== "no_payment_required") {
        return json({ ok: true, pending: true });
      }
      const items = await stripeApi<{ data: Obj[] }>(`checkout/sessions/${o.id}/line_items?limit=20`);
      for (const it of items.data) {
        sales.push({
          action: "grant", event: event.type, email: o.customer_details?.email ?? o.customer_email, name: o.customer_details?.name,
          productId: priceOf(it), transaction: o.payment_intent ?? o.subscription ?? o.id, customerId: o.customer ?? null,
        });
      }
    } else if (event.type === "invoice.paid") {
      // Só renovações: a primeira fatura da assinatura já foi tratada no checkout
      if (o.billing_reason !== "subscription_cycle") return json({ ok: true, ignored: "primeira fatura" });
      for (const line of o.lines?.data ?? []) {
        sales.push({ action: "renew", event: event.type, email: o.customer_email, productId: priceOf(line), transaction: o.id, customerId: o.customer ?? null });
      }
    } else if (event.type === "customer.subscription.deleted") {
      const customer = await stripeApi<Obj>(`customers/${o.customer}`);
      for (const it of o.items?.data ?? []) {
        sales.push({ action: "revoke", event: event.type, email: customer.email, productId: priceOf(it), transaction: o.id, customerId: o.customer });
      }
    } else if (event.type === "charge.refunded") {
      // Estorno: descobre o que aquela compra liberou pelo registro da venda (mesmo payment_intent)
      const { data: sold } = await db.from("payment_events").select("email, product_id")
        .eq("provider", "stripe").eq("transaction", String(o.payment_intent ?? "")).eq("status", "processed");
      for (const s of sold ?? []) {
        sales.push({ action: "revoke", event: event.type, email: s.email ?? undefined, productId: s.product_id ?? "", transaction: o.id });
      }
    } else {
      return json({ ok: true, ignored: event.type });
    }

    if (!sales.length) {
      await db.from("payment_events").insert({ provider: "stripe", event: event.type, status: "ignored", detail: "Nenhum item reconhecido", transaction: event.id, payload: o });
      return json({ ok: true, ignored: true });
    }
    // Um item por vez; se algum falhar, devolve 500 e o Stripe reenvia (os já processados viram "duplicate")
    for (const s of sales) {
      const res = await processSale(db, "stripe", s, { event_id: event.id, type: event.type });
      if (res.status >= 500) return res;
    }
    return json({ ok: true, items: sales.length });
  } catch (e) {
    await db.from("payment_events").insert({ provider: "stripe", event: event.type, status: "error", detail: e instanceof Error ? e.message : String(e), transaction: event.id, payload: o });
    return json({ error: "Falha ao processar" }, 500);
  }
});
