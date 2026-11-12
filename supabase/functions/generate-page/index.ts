// Páginas (Fase 5):
// { action: "create", mode: "zero" | "clone" | "remix", model, brief, prompt?, image?, reference_url?, template_html?, assets? }
//    -> { page }   (cobra 1 geração de Páginas e cria a página)
// { action: "edit", model, instruction, css, html, scope: "page" | "section" } -> { css, html }   (cobra o custo de ação extra da ferramenta)
// { action: "section", model, instruction, css, sections, about } -> { css, html }   (cobra o custo de ação extra da ferramenta)
import { attachOffer, offerContext } from "../_shared/offerContext.ts";
import { adminClient, corsHeaders, getUser, json, resolveApiKey, storageRef } from "../_shared/supabase.ts";
import { AiError, generateText, getModel, type InputImage, modelFor } from "../_shared/ai.ts";
import { ERRORS, errorResponse, extraCost } from "../_shared/runner.ts";
import {
  cleanCreateBrief, cleanHtml, createPrompt, editPrompt, fetchReferenceHtml, sectionPrompt, splitStyle, titleOf,
} from "../_shared/paginas.ts";

ERRORS.EDIT_NEEDS_ACCESS = [403, "A edição com IA faz parte do acesso completo às Páginas. Libere a ferramenta para editar com IA (a edição manual continua liberada)."];
ERRORS.BAD_REFERENCE_URL = [400, "Não foi possível ler esse link. Use um endereço https público ou envie um print da página."];

// As imagens da página ficam no bucket público `page-assets` (a página publicada precisa delas sem login)
function storageUrl(u: unknown) {
  const ref = storageRef(u);
  return ref && ref.bucket !== "generations" ? ref.url : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);
  const body = await req.json().catch(() => ({}));
  const db = adminClient();
  const modelId = String(body.model ?? "");

  if (body.action === "create") {
    const mode = ["zero", "clone", "remix"].includes(body.mode) ? body.mode : "zero";
    const brief = cleanCreateBrief(body.brief ?? {});
    const prompt = String(body.prompt ?? "").trim().slice(0, 4000);
    if (!brief.about && !brief.copy && !prompt) return json({ error: "Conte sobre o que é a página (produto, oferta ou copy)." }, 400);
    const image: InputImage | null = body.image?.data ? { mime: String(body.image.mime), data: String(body.image.data) } : null;
    const templateHtml = mode === "remix" ? String(body.template_html ?? "").slice(0, 120000) : "";
    if (mode === "remix" && !templateHtml) return json({ error: "Escolha um template" }, 400);
    if (mode === "clone" && !image && !body.reference_url) return json({ error: "Envie um print ou o link da página de referência" }, 400);
    const assets = (Array.isArray(body.assets) ? body.assets : []).map(storageUrl).filter(Boolean).slice(0, 6) as string[];

    const { data: gen, error: startErr } = await db.rpc("start_generation", {
      p_user: user.id, p_tool: "paginas", p_title: (brief.name || "Nova página").slice(0, 120), p_kind: "page",
    });
    if (startErr) return errorResponse(new Error(startErr.message), "Não foi possível iniciar a geração");

    try {
      const referenceHtml = mode === "clone" && body.reference_url ? await fetchReferenceHtml(String(body.reference_url)) : "";
      const model = modelFor(modelId, "gemini-flash", "text", gen.mode);
      const apiKey = await resolveApiKey(user.id, model.provider);
      const p = createPrompt(mode, brief, assets, { templateHtml, referenceHtml, hasImage: !!image, prompt });
      const offer = await attachOffer(db, gen.id, user.id, body.offer_id, body.hypothesis);
      const userPrompt = offer ? `${await offerContext(db, user.id, offer)}\n\n---\n\n${p.user}` : p.user;
      const out = await generateText({ model, apiKey, system: p.system, messages: [{ role: "user", content: userPrompt }], images: image ? [image] : [], fast: true });
      const html = cleanHtml(out);
      if (!/<\/html>/i.test(html) || !html.includes("data-section")) throw new AiError("A IA não devolveu uma página completa. Tente de novo.");
      const name = (brief.name || titleOf(html) || "Nova página").slice(0, 120);

      const { data: page, error: pageErr } = await db.from("pages").insert({ user_id: user.id, name, html }).select().single();
      if (pageErr) throw new Error(pageErr.message);
      await db.from("generations").update({ title: name, content: { page_id: page.id, mode, model: modelId } }).eq("id", gen.id);
      return json({ page });
    } catch (e) {
      await db.rpc("refund_generation", { p_generation: gen.id });
      return errorResponse(e, "Falha ao criar a página. Tente de novo.");
    }
  }

  if (body.action === "edit" || body.action === "section") {
    const instruction = String(body.instruction ?? "").trim().slice(0, 2000);
    if (instruction.length < 3) return json({ error: "Descreva a alteração" }, 400);
    const css = String(body.css ?? "").slice(0, 80000);
    const { data: charged, error: chargeErr } = await db.rpc("charge_tool_credits", {
      p_user: user.id, p_tool: "paginas", p_cost: await extraCost(db, "paginas"), p_reason: "Edição com IA: Páginas",
    });
    if (chargeErr) return errorResponse(new Error(chargeErr.message), "Não foi possível iniciar a edição");

    try {
      const model = getModel(modelId, "gemini-flash");
      const apiKey = await resolveApiKey(user.id, model.provider);
      let p;
      if (body.action === "edit") {
        const html = String(body.html ?? "").slice(0, 200000);
        if (!html.trim()) throw new AiError("Nada para editar.");
        p = editPrompt(css, html, instruction, body.scope === "section" ? "section" : "page");
      } else {
        const sections = (Array.isArray(body.sections) ? body.sections : []).map(String).slice(0, 40);
        p = sectionPrompt(css, sections, instruction, String(body.about ?? "").slice(0, 2000));
      }
      const out = splitStyle(await generateText({ model, apiKey, system: p.system, messages: [{ role: "user", content: p.user }], fast: true }));
      if (!out.html.includes("data-section")) throw new AiError("A IA não devolveu a seção no formato esperado. Tente de novo.");
      return json(out);
    } catch (e) {
      if (charged > 0) await db.rpc("grant_credits", { p_user: user.id, p_amount: charged, p_reason: "Estorno de edição", p_ref: "paginas" });
      return errorResponse(e, "Falha ao editar a página. Tente de novo.");
    }
  }

  return json({ error: "Ação inválida" }, 400);
});
