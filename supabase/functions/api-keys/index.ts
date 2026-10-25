// Salva, testa e remove a chave de API do cliente (BYOK).
// GET                                         -> { platform: { openai, google } } (só se a chave existe)
// POST   { provider: "openai" | "google", key: string }
// DELETE { provider }
import { encrypt } from "../_shared/crypto.ts";
import { adminClient, corsHeaders, getUser, json } from "../_shared/supabase.ts";

async function validate(provider: string, key: string): Promise<boolean> {
  if (provider === "openai") {
    const r = await fetch("https://api.openai.com/v1/models", { headers: { Authorization: `Bearer ${key}` } });
    return r.ok;
  }
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`);
  return r.ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);

  // O seletor de modelo esconde o provedor sem chave da plataforma (ex.: OpenAI ainda não cadastrada)
  if (req.method === "GET") {
    return json({ platform: { openai: !!Deno.env.get("OPENAI_API_KEY"), google: !!Deno.env.get("GOOGLE_API_KEY") } });
  }

  const body = await req.json().catch(() => ({}));
  const provider = body.provider;
  if (provider !== "openai" && provider !== "google") return json({ error: "Provedor inválido" }, 400);

  const db = adminClient();

  if (req.method === "DELETE") {
    await db.from("api_keys").delete().eq("user_id", user.id).eq("provider", provider);
    return json({ ok: true });
  }

  const key = String(body.key ?? "").trim();
  if (key.length < 20) return json({ error: "Chave muito curta" }, 400);
  if (!(await validate(provider, key))) return json({ error: "A chave foi recusada pelo provedor" }, 400);

  const { error } = await db.from("api_keys").upsert({
    user_id: user.id,
    provider,
    ciphertext: await encrypt(key),
    last4: key.slice(-4),
  });
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, last4: key.slice(-4) });
});
