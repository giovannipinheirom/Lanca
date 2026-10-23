// Recebe as notificações de venda e libera (ou retira) plano, ferramenta ou créditos.
// URL para cadastrar na plataforma de pagamento:
//   https://<projeto>.supabase.co/functions/v1/payment-webhook?provider=hotmart&token=<WEBHOOK_TOKEN>
// provider: hotmart | kiwify | ticto | outro
// "outro" aceita o formato { event: "approved"|"renewed"|"refunded", email, name, product_id }
// (útil para Stripe ou qualquer integração via n8n/Make).
import { adminClient, corsHeaders, json } from "../_shared/supabase.ts";

type Action = "grant" | "renew" | "revoke" | "ignore";
interface Normalized {
  action: Action;
  event: string;
  email?: string;
  name?: string;
  productId?: string;
}

// deno-lint-ignore no-explicit-any
function normalize(provider: string, b: any): Normalized {
  if (provider === "hotmart") {
    const event = String(b.event ?? "");
    const recurrence = Number(b.data?.purchase?.recurrence_number ?? 1);
    const action: Action =
      event === "PURCHASE_APPROVED" ? (recurrence > 1 ? "renew" : "grant")
      : ["PURCHASE_REFUNDED", "PURCHASE_CHARGEBACK", "PURCHASE_CANCELED", "SUBSCRIPTION_CANCELLATION"].includes(event) ? "revoke"
      : "ignore";
    return { action, event, email: b.data?.buyer?.email, name: b.data?.buyer?.name, productId: String(b.data?.product?.id ?? "") };
  }
  if (provider === "kiwify") {
    const event = String(b.webhook_event_type ?? b.order_status ?? "");
    const action: Action =
      event === "order_approved" || b.order_status === "paid" ? "grant"
      : event === "subscription_renewed" ? "renew"
      : ["order_refunded", "chargeback", "subscription_canceled"].includes(event) || ["refunded", "chargedback"].includes(b.order_status) ? "revoke"
      : "ignore";
    return { action, event, email: b.Customer?.email, name: b.Customer?.full_name, productId: String(b.Product?.product_id ?? "") };
  }
  if (provider === "ticto") {
    const event = String(b.status ?? "");
    const action: Action =
      ["authorized", "approved", "paid"].includes(event) ? "grant"
      : ["refunded", "chargeback", "subscription_canceled", "canceled"].includes(event) ? "revoke"
      : "ignore";
    return { action, event, email: b.customer?.email, name: b.customer?.name, productId: String(b.item?.product_id ?? "") };
  }
  const event = String(b.event ?? "");
  const action: Action = event === "approved" ? "grant" : event === "renewed" ? "renew" : event === "refunded" ? "revoke" : "ignore";
  return { action, event, email: b.email, name: b.name, productId: String(b.product_id ?? "") };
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

  const n = normalize(provider, payload);
  const email = n.email?.trim().toLowerCase();
  const log = (status: string, detail: string) =>
    db.from("payment_events").insert({ provider, event: n.event, email, product_id: n.productId, status, detail, payload });

  if (n.action === "ignore" || !email || !n.productId) {
    await log("ignored", n.action === "ignore" ? "Evento sem ação" : "Sem e-mail ou produto");
    return json({ ok: true, ignored: true });
  }

  const { data: product } = await db.from("payment_products").select("*")
    .eq("provider", provider).eq("external_product_id", n.productId).eq("active", true).maybeSingle();
  if (!product) {
    await log("ignored", `Produto ${n.productId} não cadastrado em Pagamentos`);
    return json({ ok: true, ignored: true });
  }

  try {
    let { data: profile } = await db.from("profiles").select("id").eq("email", email).maybeSingle();

    if (!profile && n.action !== "revoke") {
      // Cria a conta e envia o convite por e-mail para o cliente definir a senha
      const { data: invited, error } = await db.auth.admin.inviteUserByEmail(email, { data: { full_name: n.name ?? "" } });
      if (error) throw error;
      profile = { id: invited.user.id };
    }
    if (!profile) {
      await log("ignored", "Cliente não encontrado para estorno");
      return json({ ok: true, ignored: true });
    }
    const userId = profile.id;
    const label = product.label || n.productId;

    if (product.grant_type === "plan") {
      if (n.action === "grant") {
        await db.rpc("admin_set_plan", { p_user: userId, p_plan: product.grant_value });
      } else if (n.action === "renew") {
        const { data: plan } = await db.from("plans").select("monthly_credits, name").eq("id", product.grant_value).single();
        await db.rpc("grant_credits", { p_user: userId, p_amount: plan?.monthly_credits ?? 0, p_reason: `Renovação ${plan?.name ?? ""}`, p_ref: product.grant_value });
      } else {
        await db.from("profiles").update({ plan_id: "free" }).eq("id", userId);
      }
    } else if (product.grant_type === "tool") {
      if (n.action === "revoke") {
        await db.from("user_tools").delete().eq("user_id", userId).eq("tool_id", product.grant_value);
      } else {
        await db.from("user_tools").upsert({ user_id: userId, tool_id: product.grant_value, source: "purchase" });
      }
    } else if (product.grant_type === "credits" && n.action !== "revoke") {
      await db.rpc("grant_credits", { p_user: userId, p_amount: product.credits, p_reason: `Compra: ${label}`, p_ref: n.productId });
    }

    await log("processed", `${n.action} → ${product.grant_type} ${product.grant_value ?? product.credits}`);
    return json({ ok: true });
  } catch (e) {
    await log("error", e instanceof Error ? e.message : String(e));
    return json({ error: "Falha ao processar" }, 500);
  }
});
