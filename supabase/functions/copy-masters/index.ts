// "Escrever com os 5 Mestres da Copy": gera opções de título + subtítulo para criativos.
// Faz um Avatar Research (Kennedy + Schwartz) e revisa cada opção com o
// "Comitê dos 5 Mestres" (Kennedy, Schwartz, Halbert, Deutsch, Hormozi).
import { adminClient, corsHeaders, getUser, json, resolveApiKey } from "../_shared/supabase.ts";
import { AiError, generateJson, getModel } from "../_shared/ai.ts";

interface Result {
  avatar: { dores: string[]; desejos: string[]; crencas: string[]; nivel_consciencia: string };
  variations: { headline: string; subheadline: string; angle: string; master: string }[];
}

const SYSTEM = `Você é uma equipe de copywriters de resposta direta escrevendo textos curtos para criativos de imagem (anúncios do Meta Ads) em português do Brasil.

Processo obrigatório:
1. AVATAR RESEARCH: responda internamente às 10 perguntas de Dan Kennedy sobre o público (o que o mantém acordado à noite, do que tem medo, com o que está irritado, quais frustrações diárias, que tendências vê, o que deseja secretamente, como decide, que linguagem usa, quem já vende algo parecido, quem culpa) e classifique o nível de consciência segundo Eugene Schwartz.
2. CRIAÇÃO: escreva as opções, cada uma com um ÂNGULO diferente (dor, desejo, mecanismo, contraintuitivo, identificação, urgência...).
3. COMITÊ DOS 5 MESTRES: revise cada opção como Kennedy (clareza e resposta direta), Schwartz (adequação ao nível de consciência), Halbert (gancho e emoção), Deutsch (simplicidade e humor/ironia quando couber) e Hormozi (valor percebido e especificidade). Fique só com a versão mais forte de cada.

Regras do texto na imagem:
- headline: no máximo 8 palavras, forte, específica, fácil de ler no celular.
- subheadline: no máximo 16 palavras, complementa a headline.
- Siga as políticas do Meta Ads: não afirme nem insinue características pessoais do leitor ("você é gordo?", "está endividado?"), não prometa resultado garantido, nada de antes/depois, sem números ou provas inventadas.
- Sem clichês de IA ("descubra o segredo", "transforme sua vida", "revolucionário").

Responda SOMENTE com JSON no formato:
{"avatar":{"dores":[...],"desejos":[...],"crencas":[...],"nivel_consciencia":"..."},"variations":[{"headline":"...","subheadline":"...","angle":"...","master":"nome do mestre que mais influenciou"}]}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);

  const body = await req.json().catch(() => ({}));
  const audience = String(body.audience ?? "").trim();
  const count = Math.min(Math.max(Number(body.count) || 3, 1), 10);
  if (audience.length < 10) return json({ error: "Descreva o público com um pouco mais de detalhe" }, 400);

  const db = adminClient();
  const { data: access } = await db.rpc("tool_access", { p_user: user.id, p_tool: "criativos" });
  const status = access?.[0]?.status;
  if (status === "locked" || status === "disabled") return json({ error: "Você não tem acesso aos Criativos." }, 403);

  try {
    const model = getModel(String(body.model ?? ""), "gemini-flash");
    const apiKey = await resolveApiKey(user.id, model.provider);
    const user_prompt = `Público e oferta: ${audience}\n${body.context ? `Contexto extra: ${String(body.context).slice(0, 1500)}\n` : ""}Quantidade de opções: ${count}`;
    const result = await generateJson<Result>({ model, apiKey, system: SYSTEM, user: user_prompt });
    const variations = (result.variations ?? []).slice(0, count).map((v) => ({
      headline: String(v.headline ?? "").trim(),
      subheadline: String(v.subheadline ?? "").trim(),
      angle: String(v.angle ?? ""),
      master: String(v.master ?? ""),
    })).filter((v) => v.headline);
    return json({ avatar: result.avatar ?? null, variations });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes("MISSING_USER_KEY")) return json({ error: "Seu plano usa sua própria chave de API. Cadastre a chave em Configurações > Chaves de API." }, 400);
    if (msg.includes("MISSING_PLATFORM_KEY")) return json({ error: "A plataforma ainda não tem chave de API configurada. Avise o suporte." }, 500);
    if (e instanceof AiError) return json({ error: msg }, 502);
    console.error(e);
    return json({ error: "Falha ao escrever as copies. Tente de novo." }, 500);
  }
});
