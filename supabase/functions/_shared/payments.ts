// Aplica uma venda normalizada (de qualquer plataforma) ao cliente: libera plano, ferramenta ou créditos,
// renova, revoga. Usado por payment-webhook (Hotmart, Kiwify, Ticto, outro) e stripe-webhook.
// Regras: a mesma venda nunca libera duas vezes (RN09); erro do banco vira "error" + 500 (a plataforma reenvia).
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { json } from "./supabase.ts";

export type Action = "grant" | "renew" | "revoke" | "ignore";

export interface Sale {
  action: Action;
  event: string;
  email?: string;
  name?: string;
  productId: string;
  transaction?: string | null; // código da venda / id do evento
  customerId?: string | null; // cliente na plataforma (Stripe: cus_...)
}

export async function processSale(db: SupabaseClient, provider: string, n: Sale, payload: unknown): Promise<Response> {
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
    const must = ({ error }: { error: unknown }) => { if (error) throw error; };
    let added: number | null = null;
    let note = "";

    if (n.customerId) must(await db.from("profiles").update({ stripe_customer_id: n.customerId }).eq("id", userId));

    if (product.grant_type === "plan") {
      if (n.action === "grant") {
        must(await db.rpc("admin_set_plan", { p_user: userId, p_plan: product.grant_value }));
        // Pagamento único que vale N meses (anual no Pix): a função diária repõe os créditos todo mês
        if (product.months) {
          const r = await db.rpc("grant_prepaid_plan", { p_user: userId, p_months: product.months });
          must(r);
          note = ` até ${String(r.data).slice(0, 10)}`;
        }
      } else if (n.action === "renew") {
        // Completa o saldo até o limite mensal (plano + ferramentas avulsas); não acumula
        const r = await db.rpc("renew_plan_credits", { p_user: userId, p_plan: product.grant_value });
        must(r);
        added = r.data;
      } else {
        must(await db.from("profiles").update({ plan_id: "free", plan_paid_until: null, prepaid_renewed_at: null }).eq("id", userId));
      }
    } else if (product.grant_type === "tool") {
      if (n.action === "revoke") {
        must(await db.from("user_tools").delete().eq("user_id", userId).eq("tool_id", product.grant_value));
      } else {
        const r = await db.rpc("grant_tool_purchase", { p_user: userId, p_tool: product.grant_value, p_renew: n.action === "renew" });
        must(r);
        added = r.data;
      }
    } else if (product.grant_type === "kit" && n.action === "grant") {
      // Order bump: as 3 ofertas que mais subiram na última mineração, criadas na conta do cliente
      const r = await db.rpc("grant_offer_kit", { p_user: userId });
      must(r);
      note = ` (${r.data} ofertas do kit)`;
    } else if (product.grant_type === "credits" && n.action !== "revoke") {
      must(await db.rpc("grant_credits", { p_user: userId, p_amount: product.credits, p_reason: `Compra: ${label}`, p_ref: n.productId }));
      added = product.credits;
    }

    const what = product.grant_type === "credits" ? "créditos" : product.grant_type === "kit" ? "kit de ofertas" : `${product.grant_type} ${product.grant_value}`;
    await log("processed", `${n.action} → ${what}${note}${added ? ` (+${added} créditos)` : ""}`);
    return json({ ok: true });
  } catch (e) {
    await log("error", e instanceof Error ? e.message : String(e));
    return json({ error: "Falha ao processar" }, 500);
  }
}
