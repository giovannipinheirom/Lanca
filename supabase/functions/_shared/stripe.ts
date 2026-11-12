// Stripe sem SDK: verificação da assinatura do webhook (Web Crypto) e chamadas simples à API.
// Segredos: STRIPE_SECRET_KEY (sk_test_... no teste) e STRIPE_WEBHOOK_SECRET (whsec_...).

const enc = new TextEncoder();

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Confere o cabeçalho Stripe-Signature ("t=<timestamp>,v1=<hmac>") contra o corpo bruto.
 * Recusa assinatura errada e evento com mais de 5 minutos (proteção contra reenvio).
 */
export async function verifyStripeSignature(raw: string, header: string | null, secret: string, toleranceSec = 300, now = Date.now()) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(",").map((kv) => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1)]; }));
  const t = Number(parts.t);
  const sigs = header.split(",").filter((kv) => kv.startsWith("v1=")).map((kv) => kv.slice(3));
  if (!t || !sigs.length) return false;
  if (Math.abs(now / 1000 - t) > toleranceSec) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${t}.${raw}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((s) => timingSafeEqual(s, hex));
}

export async function stripeApi<T>(path: string, init: { method?: "GET" | "POST"; form?: Record<string, string>; idempotencyKey?: string } = {}): Promise<T> {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("STRIPE_SECRET_KEY não configurada");
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: init.method ?? "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      ...(init.form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      // Cobrança que não pode repetir (downsell, upgrade): o Stripe devolve a mesma resposta no reenvio
      ...(init.idempotencyKey ? { "Idempotency-Key": init.idempotencyKey } : {}),
    },
    body: init.form ? new URLSearchParams(init.form).toString() : undefined,
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message ?? `Stripe respondeu ${r.status}`);
  return data as T;
}

/** id do preço numa linha de item/fatura (a API mudou o lugar do campo em 2025). */
// deno-lint-ignore no-explicit-any
export const priceOf = (line: any): string => String(line?.price?.id ?? line?.pricing?.price_details?.price ?? line?.plan?.id ?? "");
