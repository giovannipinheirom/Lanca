// Medição no navegador (briefing de 12/11/2026, §5).
// - Meta Pixel: só carrega com VITE_META_PIXEL_ID e depois que a pessoa aceita os cookies de medição (LGPD).
//   Purchase e StartTrial também vão pelo servidor (API de Conversões), com o mesmo event_id.
// - Eventos de produto: gravados na tabela events (backend.trackEvent); falha nunca atrapalha o uso.
import { backend } from "./backend";

const PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID as string | undefined;
const CONSENT = "lanca-cookies";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };
declare global {
  interface Window { fbq?: Fbq; _fbq?: Fbq }
}

export type Consent = "aceito" | "recusado" | null;

export function getConsent(): Consent {
  try { const v = localStorage.getItem(CONSENT); return v === "aceito" || v === "recusado" ? v : null; } catch { return null; }
}

export function setConsent(v: "aceito" | "recusado") {
  try { localStorage.setItem(CONSENT, v); } catch { /* sem armazenamento */ }
  if (v === "aceito") loadPixel();
}

export const pixelConfigured = () => !!PIXEL_ID;

let loaded = false;
function loadPixel() {
  if (loaded || !PIXEL_ID || getConsent() !== "aceito" || typeof window === "undefined") return;
  loaded = true;
  // Snippet oficial do Pixel, sem o <script> inline
  const f: Fbq = function (...args: unknown[]) { if (f.callMethod) f.callMethod(...args); else f.queue!.push(args); } as Fbq;
  f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
  window.fbq = f; window._fbq = f;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  f("init", PIXEL_ID);
}

/** Evento do Pixel (PageView, ViewContent, InitiateCheckout, Purchase, StartTrial). eventID deduplica com o servidor. */
export function pixel(event: string, params?: Record<string, unknown>, eventId?: string) {
  loadPixel();
  if (!window.fbq) return;
  window.fbq("track", event, params ?? {}, eventId ? { eventID: eventId } : undefined);
}

/** Evento de produto (onboarding_step_completed, radar_offer_started, upgrade_clicked...). */
export function trackEvent(name: string, props: Record<string, unknown> = {}) {
  backend.trackEvent(name, props).catch(() => {});
}

/** Cookies do Meta para mandar no checkout (deduplicação e atribuição no servidor). */
export function metaCookies(): { fbp?: string; fbc?: string } {
  const get = (k: string) => document.cookie.split("; ").find((c) => c.startsWith(`${k}=`))?.slice(k.length + 1);
  const fbclid = new URLSearchParams(location.search).get("fbclid");
  return { fbp: get("_fbp"), fbc: get("_fbc") ?? (fbclid ? `fb.1.${Date.now()}.${fbclid}` : undefined) };
}
