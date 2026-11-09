import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { priceOf, verifyStripeSignature } from "../functions/_shared/stripe.ts";

// Assinatura do webhook do Stripe: "t=<timestamp>,v1=<HMAC-SHA256 de `${t}.${corpo}`>"
const secret = "whsec_teste";
const body = JSON.stringify({ id: "evt_1", type: "invoice.paid" });
const sign = (t: number, payload = body, key = secret) => createHmac("sha256", key).update(`${t}.${payload}`).digest("hex");

describe("verifyStripeSignature", () => {
  const now = 1_800_000_000_000;
  const t = Math.floor(now / 1000);

  it("aceita a assinatura certa", async () => {
    expect(await verifyStripeSignature(body, `t=${t},v1=${sign(t)}`, secret, 300, now)).toBe(true);
  });
  it("aceita quando há mais de uma assinatura (troca de segredo)", async () => {
    expect(await verifyStripeSignature(body, `t=${t},v1=deadbeef,v1=${sign(t)}`, secret, 300, now)).toBe(true);
  });
  it("recusa segredo errado, corpo alterado e cabeçalho ausente", async () => {
    expect(await verifyStripeSignature(body, `t=${t},v1=${sign(t, body, "outro")}`, secret, 300, now)).toBe(false);
    expect(await verifyStripeSignature(`${body} `, `t=${t},v1=${sign(t)}`, secret, 300, now)).toBe(false);
    expect(await verifyStripeSignature(body, null, secret, 300, now)).toBe(false);
  });
  it("recusa evento com mais de 5 minutos (reenvio)", async () => {
    const old = t - 301;
    expect(await verifyStripeSignature(body, `t=${old},v1=${sign(old)}`, secret, 300, now)).toBe(false);
  });
});

describe("priceOf", () => {
  it("lê o preço no formato antigo e no novo da API", () => {
    expect(priceOf({ price: { id: "price_a" } })).toBe("price_a");
    expect(priceOf({ pricing: { price_details: { price: "price_b" } } })).toBe("price_b");
    expect(priceOf({})).toBe("");
  });
});
