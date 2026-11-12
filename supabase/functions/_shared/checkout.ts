// Checkout de resposta direta (briefing de 12/11/2026, §3). Montagem dos parâmetros do Stripe Checkout em funções
// puras (testadas em supabase/tests/stripe-checkout.test.ts); a função checkout/index.ts chama a API.
//   Mensal: assinatura com trial de N dias e cartão obrigatório; o bump entra como item único na primeira fatura.
//   Anual: pagamento único (aceita Pix se a conta tiver), com o bump junto.

export interface CheckoutInput {
  interval: "month" | "year";
  planPrice: string; // price_... do plano (mensal recorrente ou anual único)
  bumpPrice?: string | null; // price_... do bump, se marcado
  trialDays: number;
  successUrl: string;
  cancelUrl: string;
  email?: string | null;
  clientReferenceId?: string | null;
  pix?: boolean;
  metadata?: Record<string, string | null | undefined>;
}

/** Corpo application/x-www-form-urlencoded da sessão de checkout. */
export function checkoutForm(i: CheckoutInput): Record<string, string> {
  const f: Record<string, string> = {
    mode: i.interval === "month" ? "subscription" : "payment",
    success_url: i.successUrl,
    cancel_url: i.cancelUrl,
    locale: "pt-BR",
    "line_items[0][price]": i.planPrice,
    "line_items[0][quantity]": "1",
    allow_promotion_codes: "true",
    billing_address_collection: "auto",
    "phone_number_collection[enabled]": "true",
  };
  if (i.bumpPrice) {
    f["line_items[1][price]"] = i.bumpPrice;
    f["line_items[1][quantity]"] = "1";
  }
  if (i.interval === "month") {
    if (i.trialDays > 0) f["subscription_data[trial_period_days]"] = String(i.trialDays);
    f.payment_method_collection = "always"; // trial com cartão
  } else {
    f["payment_method_types[0]"] = "card";
    if (i.pix) f["payment_method_types[1]"] = "pix";
    f.customer_creation = "always"; // cliente salvo para o upsell de 1 clique
    f["payment_intent_data[setup_future_usage]"] = "off_session";
  }
  if (i.email) f.customer_email = i.email;
  if (i.clientReferenceId) f.client_reference_id = i.clientReferenceId;
  for (const [k, v] of Object.entries(i.metadata ?? {})) if (v) f[`metadata[${k}]`] = String(v).slice(0, 480);
  return f;
}

/** Upgrade Radar → Pro na mesma assinatura: troca o preço, encerra o trial e aplica o cupom do 1º mês. */
export function upgradeForm(o: { itemId: string; proPrice: string; coupon?: string | null; trialing: boolean }): Record<string, string> {
  const f: Record<string, string> = {
    "items[0][id]": o.itemId,
    "items[0][price]": o.proPrice,
    proration_behavior: "none",
    billing_cycle_anchor: "now", // cobra o 1º mês do Pro agora, com o cartão salvo
    payment_behavior: "error_if_incomplete",
    cancel_at_period_end: "false",
  };
  if (o.trialing) f.trial_end = "now";
  if (o.coupon) f["discounts[0][coupon]"] = o.coupon;
  return f;
}
