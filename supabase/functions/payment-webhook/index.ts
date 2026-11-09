// Recebe as notificações de venda e libera (ou retira) plano, ferramenta ou créditos.
// URL para cadastrar na plataforma de pagamento:
//   https://<projeto>.supabase.co/functions/v1/payment-webhook?provider=hotmart&token=<WEBHOOK_TOKEN>
// provider: hotmart | kiwify | ticto | outro
// "outro" aceita o formato { event: "approved"|"renewed"|"refunded", email, name, product_id, transaction_id }
// (útil para Doppus ou qualquer integração via n8n/Make). O Stripe tem a função própria: stripe-webhook.
import { adminClient, corsHeaders, json } from "../_shared/supabase.ts";
import { processSale, type Action, type Sale } from "../_shared/payments.ts";

type Normalized = Sale;

// deno-lint-ignore no-explicit-any
function normalize(provider: string, b: any): Normalized {
  if (provider === "hotmart") {
    const event = String(b.event ?? "");
    const recurrence = Number(b.data?.purchase?.recurrence_number ?? 1);
    const action: Action =
      event === "PURCHASE_APPROVED" ? (recurrence > 1 ? "renew" : "grant")
      : ["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_CANCELED", "SUBSCRIPTION_CANCELLATION"].includes(event) ? "revoke"
      : "ignore";
    return { action, event, email: b.data?.buyer?.email, name: b.data?.buyer?.name, productId: String(b.data?.product?.id ?? ""), transaction: b.data?.purchase?.transaction };
  }
  if (provider === "kiwify") {
    const event = String(b.webhook_event_type ?? b.order_status ?? "");
    const action: Action =
      event === "order_approved" || b.order_status === "paid" ? "grant"
      : event === "subscription_renewed" ? "renew"
      : ["order_refunded", "chargeback", "subscription_canceled"].includes(event) || ["refunded", "chargedback"].includes(b.order_status) ? "revoke"
      : "ignore";
    return { action, event, email: b.Customer?.email, name: b.Customer?.full_name, productId: String(b.Product?.product_id ?? ""), transaction: b.order_id };
  }
  if (provider === "ticto") {
    const event = String(b.status ?? "");
    const action: Action =
      ["authorized", "approved", "paid"].includes(event) ? "grant"
      : ["refunded", "chargeback", "subscription_canceled", "canceled"].includes(event) ? "revoke"
      : "ignore";
    return { action, event, email: b.customer?.email, name: b.customer?.name, productId: String(b.item?.product_id ?? ""), transaction: b.order?.hash ?? b.transaction?.hash };
  }
  const event = String(b.event ?? "");
  const action: Action = event === "approved" ? "grant" : event === "renewed" ? "renew" : event === "refunded" ? "revoke" : "ignore";
  return { action, event, email: b.email, name: b.name, productId: String(b.product_id ?? ""), transaction: b.transaction_id };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const url = new URL(req.url);
  const provider = url.searchParams.get("provider") ?? "outro";
  const expected = Deno.env.get("WEBHOOK_TOKEN");
  if (!expected || url.searchParams.get("token") !== expected) return json({ error: "Token inválido" }, 401);

  const db = adminClient();
  const payload = await req.json().catch(() => null);
  if (!payload) return json({ error: "JSON inválido" }, 400);

  return processSale(db, provider, normalize(provider, payload), payload);
});
