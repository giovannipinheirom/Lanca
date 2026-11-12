import { describe, expect, it } from "vitest";
import { checkoutForm, upgradeForm } from "../functions/_shared/checkout.ts";

const base = { planPrice: "price_radar_m", trialDays: 3, successUrl: "https://x/obrigado?session_id={CHECKOUT_SESSION_ID}", cancelUrl: "https://x/oferta" };

describe("checkout de resposta direta", () => {
  it("mensal: assinatura com trial de 3 dias e cartão obrigatório, bump como 2º item", () => {
    const f = checkoutForm({ ...base, interval: "month", bumpPrice: "price_kit", metadata: { fbp: "fb.1", fbc: "", source_url: "https://x/oferta" } });
    expect(f.mode).toBe("subscription");
    expect(f["subscription_data[trial_period_days]"]).toBe("3");
    expect(f.payment_method_collection).toBe("always");
    expect(f["line_items[1][price]"]).toBe("price_kit");
    expect(f["metadata[fbp]"]).toBe("fb.1");
    expect("metadata[fbc]" in f).toBe(false);
    expect("payment_method_types[1]" in f).toBe(false);
  });

  it("anual: pagamento único, Pix quando a conta tem, cliente salvo para o upsell", () => {
    const f = checkoutForm({ ...base, interval: "year", pix: true });
    expect(f.mode).toBe("payment");
    expect(f["payment_method_types[1]"]).toBe("pix");
    expect(f.customer_creation).toBe("always");
    expect("subscription_data[trial_period_days]" in f).toBe(false);
    expect("line_items[1][price]" in f).toBe(false);
  });

  it("upgrade para o Pro: mesmo item, encerra o trial, cobra agora com cupom", () => {
    const f = upgradeForm({ itemId: "si_1", proPrice: "price_pro", coupon: "pro-1o-mes", trialing: true });
    expect(f).toMatchObject({ "items[0][id]": "si_1", "items[0][price]": "price_pro", trial_end: "now", billing_cycle_anchor: "now", "discounts[0][coupon]": "pro-1o-mes", proration_behavior: "none" });
    expect("trial_end" in upgradeForm({ itemId: "si_1", proPrice: "p", trialing: false })).toBe(false);
  });
});
