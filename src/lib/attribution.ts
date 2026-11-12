// Origem do cadastro (briefing de 12/11/2026, §5): o primeiro toque (UTM, fbclid e a página de entrada) fica no
// navegador até o cadastro e vai junto para o perfil. Lógica pura testada em attribution.test.ts.

export const HEARD_FROM = ["Instagram", "YouTube", "Grupo/comunidade", "Indicação de mentor", "Anúncio", "Outro"] as const;
export type HeardFrom = (typeof HEARD_FROM)[number];

export interface Attribution {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  fbclid?: string;
  landing?: string;
}

const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"] as const;
const STORE = "lanca-origem";

/** Lê UTM e fbclid da busca da URL; vazio se não houver nenhum. */
export function parseAttribution(search: string, path = ""): Attribution {
  const q = new URLSearchParams(search);
  const out: Attribution = {};
  for (const k of KEYS) {
    const v = q.get(k)?.trim();
    if (v) out[k] = v.slice(0, 200);
  }
  if (Object.keys(out).length && path) out.landing = path.slice(0, 200);
  return out;
}

/** Guarda o primeiro toque (não sobrescreve com visitas sem UTM). */
export function captureAttribution(search = location.search, path = location.pathname) {
  const a = parseAttribution(search, path);
  if (!Object.keys(a).length) return;
  try {
    if (!localStorage.getItem(STORE)) localStorage.setItem(STORE, JSON.stringify({ ...a, at: new Date().toISOString() }));
  } catch { /* sem armazenamento */ }
}

export function storedAttribution(): Attribution {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    return parseAttribution(new URLSearchParams(Object.entries(raw).filter(([k]) => (KEYS as readonly string[]).includes(k)) as [string, string][]).toString(), typeof raw.landing === "string" ? raw.landing : "");
  } catch {
    return {};
  }
}
