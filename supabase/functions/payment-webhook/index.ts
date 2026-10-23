// Recebe as notificações de venda e libera (ou retira) plano, ferramenta ou créditos.
// URL para cadastrar na plataforma de pagamento:
//   https://<projeto>.supabase.co/functions/v1/payment-webhook?provider=hotmart&token=<WEBHOOK_TOKEN>
// provider: hotmart | kiwify | ticto | outro
// "outro" aceita o formato { event: "approved"|"renewed"|"refunded", email, name, product_id, transaction_id }
// (útil para Stripe ou qualquer integração via n8n/Make).
import { adminClient, corsHeaders, json } from "../_shared/supabase.ts";

type Action = "grant" | "renew" | "revoke" | "ignore";
interface Normalized {
  action: Action;
  event: string;
  email?: string;
  name?: string;
  productId?: string;
  transaction?: string; // código da venda: a mesma notificação repetida não libera em dobro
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

  const n = normalize(provider, payload);
  const email = n.email?.trim().toLowerCase();
  const transaction = n.transaction ? String(n.transaction) : null;
  const log = (status: string, detail: string) =>
    db.from("payment_events").insert({ provider, event: n.event, email, product_id: n.productId, transaction, status, detail, payload });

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

  // Plataformas reenviam a notificação se não recebem resposta a tempo
  if (transaction) {
    const { data: seen } = await db.from("payment_events").select("id")
      .eq("provider", provider).eq("transaction", transaction).eq("event", n.event)
      .eq("product_id", n.productId).eq("status", "processed").limit(1);
    if (seen?.length) {
      await log("duplicate", `Venda ${transaction} já processada`);
      return json({ ok: true, duplicate: true });
    }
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

    // Erro do banco vira "error" no registro de notificações (e 500, para a plataforma reenviar)
    const must = ({ error }: { error: unknown }) => { if (error) throw error; };
    let added: number | null = null;

    if (product.grant_type === "plan") {
      if (n.action === "grant") {
        must(await db.rpc("admin_set_plan", { p_user: userId, p_plan: product.grant_value }));
      } else if (n.action === "renew") {
        // Completa o saldo até o limite mensal (plano + ferramentas avulsas); não acumula
        const r = await db.rpc("renew_plan_credits", { p_user: userId, p_plan: product.grant_value });
        must(r);
        added = r.data;
      } else {
        must(await db.from("profiles").update({ plan_id: "free" }).eq("id", userId));
      }
    } else if (product.grant_type === "tool") {
      if (n.action === "revoke") {
        must(await db.from("user_tools").delete().eq("user_id", userId).eq("tool_id", product.grant_value));
      } else {
        // Libera a ferramenta e soma os créditos inclusos dela (na renovação, completa até o limite)
        const r = await db.rpc("grant_tool_purchase", { p_user: userId, p_tool: product.grant_value, p_renew: n.action === "renew" });
        must(r);
        added = r.data;
      }
    } else if (product.grant_type === "credits" && n.action !== "revoke") {
      must(await db.rpc("grant_credits", { p_user: userId, p_amount: product.credits, p_reason: `Compra: ${label}`, p_ref: n.productId }));
      added = product.credits;
    }

    const what = product.grant_type === "credits" ? "créditos" : `${product.grant_type} ${product.grant_value}`;
    await log("processed", `${n.action} → ${what}${added ? ` (+${added} créditos)` : ""}`);
    return json({ ok: true });
  } catch (e) {
    await log("error", e instanceof Error ? e.message : String(e));
    return json({ error: "Falha ao processar" }, 500);
  }
});
