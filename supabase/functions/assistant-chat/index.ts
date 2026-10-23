// Chat do Assistente do Dashboard.
// { messages: [{ role: "user" | "assistant", content }], model } -> { reply }
// Não gasta créditos, mas só funciona para quem tem o Robô de Copy liberado (plano, avulso ou admin),
// para a conversa grátis não virar custo de API sem limite.
import { adminClient, corsHeaders, getUser, json, resolveApiKey } from "../_shared/supabase.ts";
import { generateText, getModel, type ChatMessage } from "../_shared/ai.ts";
import { errorResponse } from "../_shared/runner.ts";
import { ASSISTANT_SYSTEM } from "../_shared/copies.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));

  // Últimas 12 mensagens, cada uma com no máximo 4.000 caracteres
  const messages: ChatMessage[] = (Array.isArray(body.messages) ? body.messages : [])
    .slice(-12)
    // deno-lint-ignore no-explicit-any
    .map((m: any) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content ?? "").slice(0, 4000) }))
    .filter((m: ChatMessage) => m.content.trim());
  if (!messages.length || messages[messages.length - 1].role !== "user") return json({ error: "Escreva sua mensagem" }, 400);

  const db = adminClient();
  const { data: access } = await db.rpc("tool_access", { p_user: user.id, p_tool: "copies" });
  if (access?.[0]?.status !== "full") {
    return json({ error: "O assistente com IA faz parte do Robô de Copy. Libere o Robô de Copy ou um plano para conversar.", code: "TOOL_LOCKED" }, 403);
  }

  try {
    const { data: brand } = await db.from("branding").select("app_name").eq("id", 1).single();
    const model = getModel(String(body.model ?? ""), "gemini-flash");
    const apiKey = await resolveApiKey(user.id, model.provider);
    const reply = await generateText({ model, apiKey, system: ASSISTANT_SYSTEM(brand?.app_name ?? "Hub IA"), messages });
    return json({ reply });
  } catch (e) {
    return errorResponse(e, "O assistente não conseguiu responder. Tente de novo.");
  }
});
