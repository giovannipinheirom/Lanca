import type { SupabaseClient } from "@supabase/supabase-js";
import type { Backend } from "./types";

// O bucket `generations` é privado (migração 0013). O banco continua guardando o link na forma pública
// ("canônica"), e este envoltório troca esses links por links assinados em tudo o que o Backend devolve,
// e desfaz a troca em tudo o que é enviado de volta. Assim nenhuma tela precisa saber disso, e um link
// assinado (que expira) nunca fica salvo no banco.

const SIGN_SECONDS = 12 * 60 * 60;
const REFRESH_MARGIN_MS = 60 * 60 * 1000;

// Métodos que não carregam arquivos de cliente: passam direto
const PASS_THROUGH = new Set(["mode", "getSessionUser", "onAuthChange", "signIn", "signUp", "resetPassword", "signOut", "webhookUrl", "getPublishedPage"]);

type Signed = { url: string; expires: number };

export function withSignedStorage(inner: Backend, sb: SupabaseClient, projectUrl: string): Backend {
  const base = `${projectUrl}/storage/v1/object/`;
  const esc = base.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
  // public/generations/<caminho>  ou  sign/generations/<caminho>?token=...
  const pattern = new RegExp(`${esc}(?:public|sign)/generations/([^\\s"'()<>?#]+)(?:\\?token=[^\\s"'()<>#&]+)?`, "g");
  const cache = new Map<string, Signed>();

  const canonical = (path: string) => `${base}public/generations/${path}`;

  const unsign = (s: string) => (s.includes("/generations/") ? s.replace(pattern, (_m, path: string) => canonical(path)) : s);

  function walk(value: unknown, fn: (s: string) => string): unknown {
    if (typeof value === "string") return fn(value);
    if (Array.isArray(value)) return value.map((v) => walk(v, fn));
    if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value)) out[k] = walk(v, fn);
      return out;
    }
    return value; // File, Blob, Date etc. ficam como estão
  }

  function collect(value: unknown, into: Set<string>) {
    if (typeof value === "string") {
      if (!value.includes("/generations/")) return;
      for (const m of value.matchAll(pattern)) into.add(decodeURIComponent(m[1]));
    } else if (Array.isArray(value)) value.forEach((v) => collect(v, into));
    else if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) Object.values(value).forEach((v) => collect(v, into));
  }

  async function sign<T>(value: T): Promise<T> {
    const paths = new Set<string>();
    collect(value, paths);
    if (!paths.size) return value;
    const now = Date.now();
    const missing = [...paths].filter((p) => (cache.get(p)?.expires ?? 0) - now < REFRESH_MARGIN_MS);
    if (missing.length) {
      const { data } = await sb.storage.from("generations").createSignedUrls(missing, SIGN_SECONDS);
      for (const row of data ?? []) {
        if (row.path && row.signedUrl && !row.error) cache.set(row.path, { url: row.signedUrl, expires: now + SIGN_SECONDS * 1000 });
      }
    }
    // Sem permissão para assinar (ou erro): mantém o link canônico, que só mostra a imagem quebrada
    return walk(value, (s) => (s.includes("/generations/") ? s.replace(pattern, (m, path: string) => cache.get(decodeURIComponent(path))?.url ?? m) : s)) as T;
  }

  return new Proxy(inner, {
    get(target, prop, receiver) {
      const orig = Reflect.get(target, prop, receiver);
      if (typeof orig !== "function" || PASS_THROUGH.has(String(prop))) return orig;
      return async (...args: unknown[]) => sign(await orig.apply(target, args.map((a) => walk(a, unsign))));
    },
  });
}
