import { createClient } from "jsr:@supabase/supabase-js@2";
import { decrypt } from "./crypto.ts";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// Cliente com a chave de serviço: ignora RLS, só usar no servidor
export function adminClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
}

// Usuário dono do token enviado pelo navegador
export async function getUser(req: Request) {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const { data } = await adminClient().auth.getUser(token);
  return data.user ?? null;
}

// Chave de API a usar numa geração: a do cliente (plano BYOK) ou a da plataforma.
// Usado pelas ferramentas nas próximas fases.
export async function resolveApiKey(userId: string, provider: "openai" | "google") {
  const db = adminClient();
  const { data: profile } = await db.from("profiles").select("plan_id, plans(byok)").eq("id", userId).single();
  // deno-lint-ignore no-explicit-any
  const byok = (profile as any)?.plans?.byok ?? false;
  if (byok) {
    const { data } = await db.from("api_keys").select("ciphertext").eq("user_id", userId).eq("provider", provider).maybeSingle();
    if (!data) throw new Error("MISSING_USER_KEY");
    return decrypt(data.ciphertext);
  }
  const key = Deno.env.get(provider === "openai" ? "OPENAI_API_KEY" : "GOOGLE_API_KEY");
  if (!key) throw new Error("MISSING_PLATFORM_KEY");
  return key;
}
