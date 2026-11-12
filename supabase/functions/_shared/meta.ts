// API de Conversões do Meta (briefing de 12/11/2026, §5): o webhook do Stripe envia Purchase e StartTrial pelo
// servidor, com o mesmo event_id do Pixel no navegador (o Meta junta os dois e conta uma vez só).
// Segredos: META_PIXEL_ID e META_CAPI_TOKEN; META_TEST_EVENT_CODE só para testar no Gerenciador de Eventos.
// Sem os segredos, não envia nada (o resto do webhook segue normal).

const enc = new TextEncoder();

async function sha256(text: string) {
  const buf = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text)));
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** E-mail e telefone normalizados como o Meta pede antes do hash (telefone só com dígitos e DDI 55). */
export function normalizeEmail(email: string | null | undefined) {
  const e = (email ?? "").trim().toLowerCase();
  return e.includes("@") ? e : "";
}
export function normalizePhone(phone: string | null | undefined) {
  const d = (phone ?? "").replace(/\D/g, "");
  if (!d) return "";
  return d.length <= 11 ? `55${d}` : d;
}

export interface MetaEventInput {
  name: "Purchase" | "StartTrial" | "InitiateCheckout";
  eventId: string;
  time?: number; // segundos
  value?: number; // em reais
  currency?: string;
  email?: string | null;
  phone?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  sourceUrl?: string | null;
  externalId?: string | null;
}

/** Monta o corpo do evento (puro, testado em supabase/tests/stripe-meta.test.ts). */
export async function buildMetaEvent(e: MetaEventInput) {
  const em = normalizeEmail(e.email);
  const ph = normalizePhone(e.phone);
  const user_data: Record<string, unknown> = {};
  if (em) user_data.em = [await sha256(em)];
  if (ph) user_data.ph = [await sha256(ph)];
  if (e.externalId) user_data.external_id = [await sha256(e.externalId)];
  if (e.fbp) user_data.fbp = e.fbp;
  if (e.fbc) user_data.fbc = e.fbc;
  return {
    event_name: e.name,
    event_time: e.time ?? Math.floor(Date.now() / 1000),
    event_id: e.eventId,
    action_source: "website",
    ...(e.sourceUrl ? { event_source_url: e.sourceUrl } : {}),
    user_data,
    custom_data: e.value != null ? { value: Math.round(e.value * 100) / 100, currency: e.currency ?? "BRL" } : {},
  };
}

export async function sendMetaEvent(e: MetaEventInput): Promise<{ sent: boolean; error?: string }> {
  const pixel = Deno.env.get("META_PIXEL_ID");
  const token = Deno.env.get("META_CAPI_TOKEN");
  if (!pixel || !token) return { sent: false, error: "sem META_PIXEL_ID/META_CAPI_TOKEN" };
  const test = Deno.env.get("META_TEST_EVENT_CODE");
  const body = { data: [await buildMetaEvent(e)], ...(test ? { test_event_code: test } : {}) };
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    if (!r.ok) return { sent: false, error: `Meta respondeu ${r.status}: ${(await r.text()).slice(0, 300)}` };
    return { sent: true };
  } catch (err) {
    return { sent: false, error: err instanceof Error ? err.message : String(err) };
  }
}
