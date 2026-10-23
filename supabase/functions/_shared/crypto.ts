// Cifra as chaves de API dos clientes (AES-GCM). O segredo fica em
// API_KEYS_SECRET nas variáveis das Edge Functions, nunca no navegador.

const enc = new TextEncoder();
const dec = new TextDecoder();

async function getKey(): Promise<CryptoKey> {
  const secret = Deno.env.get("API_KEYS_SECRET");
  if (!secret || secret.length < 32) {
    throw new Error("API_KEYS_SECRET ausente ou curto (mínimo 32 caracteres)");
  }
  const hash = await crypto.subtle.digest("SHA-256", enc.encode(secret));
  return crypto.subtle.importKey("raw", hash, "AES-GCM", false, ["encrypt", "decrypt"]);
}

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function encrypt(plain: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await getKey(), enc.encode(plain));
  return `${toB64(iv)}.${toB64(new Uint8Array(data))}`;
}

export async function decrypt(payload: string): Promise<string> {
  const [iv, data] = payload.split(".");
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, await getKey(), fromB64(data));
  return dec.decode(plain);
}
