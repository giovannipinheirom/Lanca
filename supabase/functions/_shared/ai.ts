// Chamadas aos modelos de IA (Google Gemini e OpenAI).
// Os IDs de modelo podem ser trocados por variáveis de ambiente sem mexer no código,
// ex.: MODEL_NANO_BANANA_PRO=gemini-3-pro-image

export type Provider = "google" | "openai";

export interface InputImage {
  mime: string; // image/png, image/jpeg, image/webp
  data: string; // base64 sem o prefixo data:
}

interface ModelDef {
  provider: Provider;
  apiModel: string;
}

// As chaves são os IDs que o navegador envia (src/lib/catalog.ts)
const MODELS: Record<string, ModelDef> = {
  "nano-banana-2": { provider: "google", apiModel: Deno.env.get("MODEL_NANO_BANANA_2") ?? "gemini-3.1-flash-image" },
  "nano-banana-pro": { provider: "google", apiModel: Deno.env.get("MODEL_NANO_BANANA_PRO") ?? "gemini-3-pro-image-preview" },
  "nano-banana-1": { provider: "google", apiModel: Deno.env.get("MODEL_NANO_BANANA_1") ?? "gemini-2.5-flash-image" },
  "gpt-image-2": { provider: "openai", apiModel: Deno.env.get("MODEL_GPT_IMAGE_2") ?? "gpt-image-2" },
  "gpt-image-1": { provider: "openai", apiModel: Deno.env.get("MODEL_GPT_IMAGE_1") ?? "gpt-image-1" },
  // Gemini 2.5 Pro/Flash não estão mais disponíveis para contas novas (22/10/2026)
  "gemini-flash": { provider: "google", apiModel: Deno.env.get("MODEL_GEMINI_FLASH") ?? "gemini-3.8-flash" },
  "gemini-pro": { provider: "google", apiModel: Deno.env.get("MODEL_GEMINI_PRO") ?? "gemini-3.1-pro-preview" },
  "gpt-5": { provider: "openai", apiModel: Deno.env.get("MODEL_GPT_5") ?? "gpt-5" },
  // Vídeo: Veo 3.1 Preview foi desligado na API do Gemini em 22/10/2026; o substituto é o Omni Flash
  "omni-flash": { provider: "google", apiModel: Deno.env.get("MODEL_VIDEO") ?? "gemini-omni-1.1-flash" },
};

export function getModel(id: string, fallback: string): ModelDef {
  return MODELS[id] ?? MODELS[fallback];
}

/**
 * Uso grátis (briefing de 12/11/2026, §2): é a única impressão que o cliente terá da ferramenta, então vai no
 * melhor modelo, seja qual for o escolhido na tela. Trocável por FREE_USE_IMAGE_MODEL e FREE_USE_TEXT_MODEL.
 */
export function modelFor(id: string, fallback: string, kind: "image" | "text", mode: string | null | undefined): ModelDef {
  if (mode === "trial") {
    const best = kind === "image" ? Deno.env.get("FREE_USE_IMAGE_MODEL") ?? "nano-banana-pro" : Deno.env.get("FREE_USE_TEXT_MODEL") ?? "gemini-pro";
    if (MODELS[best]) return MODELS[best];
  }
  return getModel(id, fallback);
}

export class AiError extends Error {}

async function failure(provider: string, r: Response): Promise<never> {
  const body = await r.text().catch(() => "");
  console.error(provider, r.status, body.slice(0, 800));
  if (r.status === 401 || r.status === 403) throw new AiError("A chave de API foi recusada pelo provedor. Confira a chave cadastrada.");
  if (r.status === 429) throw new AiError("Limite de uso da API atingido. Aguarde um pouco ou confira o saldo da sua conta no provedor.");
  if (body.includes("SAFETY") || body.includes("safety") || body.includes("moderation")) {
    throw new AiError("O provedor recusou o pedido pelas regras de segurança. Ajuste o texto ou as imagens.");
  }
  throw new AiError(`O provedor de IA respondeu com erro (${r.status}). Tente de novo.`);
}

// ---------------------------------------------------------------------------
// Imagem
// ---------------------------------------------------------------------------

export type Aspect = "1:1" | "4:5" | "9:16" | "16:9";

const OPENAI_SIZE: Record<Aspect, string> = {
  "1:1": "1024x1024",
  "4:5": "1024x1536",
  "9:16": "1024x1536",
  "16:9": "1536x1024",
};

export async function generateImage(opts: {
  model: ModelDef;
  apiKey: string;
  prompt: string;
  images: InputImage[];
  aspect: Aspect;
}): Promise<{ bytes: Uint8Array; mime: string }> {
  const { model, apiKey, prompt, images, aspect } = opts;

  if (model.provider === "google") {
    const parts = [
      { text: prompt },
      ...images.map((im) => ({ inline_data: { mime_type: im.mime, data: im.data } })),
    ];
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model.apiModel}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { responseModalities: ["IMAGE", "TEXT"], imageConfig: { aspectRatio: aspect } },
        }),
      },
    );
    if (!r.ok) await failure("google", r);
    const data = await r.json();
    // deno-lint-ignore no-explicit-any
    const out = data.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData || p.inline_data);
    const inline = out?.inlineData ?? out?.inline_data;
    if (!inline?.data) {
      const reason = data.candidates?.[0]?.finishReason ?? data.promptFeedback?.blockReason;
      throw new AiError(reason ? `A IA não gerou a imagem (${reason}). Ajuste o pedido e tente de novo.` : "A IA não devolveu imagem. Tente de novo.");
    }
    return { bytes: Uint8Array.from(atob(inline.data), (c) => c.charCodeAt(0)), mime: inline.mimeType ?? inline.mime_type ?? "image/png" };
  }

  // OpenAI: com imagens de referência usa /images/edits, sem elas /images/generations
  let r: Response;
  if (images.length > 0) {
    const form = new FormData();
    form.append("model", model.apiModel);
    form.append("prompt", prompt);
    form.append("size", OPENAI_SIZE[aspect]);
    form.append("quality", "high");
    images.slice(0, 10).forEach((im, i) => {
      const bin = Uint8Array.from(atob(im.data), (c) => c.charCodeAt(0));
      form.append("image[]", new Blob([bin], { type: im.mime }), `ref-${i}.${im.mime.split("/")[1] ?? "png"}`);
    });
    r = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${apiKey}` }, body: form });
  } else {
    r = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: model.apiModel, prompt, size: OPENAI_SIZE[aspect], quality: "high" }),
    });
  }
  if (!r.ok) await failure("openai", r);
  const data = await r.json();
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) throw new AiError("A IA não devolveu imagem. Tente de novo.");
  return { bytes: Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), mime: "image/png" };
}

// ---------------------------------------------------------------------------
// Texto (resposta em JSON)
// ---------------------------------------------------------------------------

export async function generateJson<T>(opts: {
  model: ModelDef;
  apiKey: string;
  system: string;
  user: string;
  images?: InputImage[]; // para análise de imagem (ex.: DNA da thumbnail)
}): Promise<T> {
  const { model, apiKey, system, user, images = [] } = opts;
  let text: string | undefined;

  if (model.provider === "google") {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model.apiModel}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{
          role: "user",
          parts: [{ text: user }, ...images.map((im) => ({ inline_data: { mime_type: im.mime, data: im.data } }))],
        }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
      }),
    });
    if (!r.ok) await failure("google", r);
    const data = await r.json();
    // deno-lint-ignore no-explicit-any
    text = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("");
  } else {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model.apiModel,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: images.length
              ? [{ type: "text", text: user }, ...images.map((im) => ({ type: "image_url", image_url: { url: `data:${im.mime};base64,${im.data}` } }))]
              : user,
          },
        ],
      }),
    });
    if (!r.ok) await failure("openai", r);
    const data = await r.json();
    text = data.choices?.[0]?.message?.content;
  }

  if (!text) throw new AiError("A IA não respondeu. Tente de novo.");
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as T;
  } catch {
    throw new AiError("A IA respondeu num formato inesperado. Tente de novo.");
  }
}

// ---------------------------------------------------------------------------
// Texto livre (conversa do assistente)
// ---------------------------------------------------------------------------

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

// images vão junto da última mensagem; fast pede menos "raciocínio" ao Gemini (respostas longas mais rápidas)
export async function generateText(opts: {
  model: ModelDef;
  apiKey: string;
  system: string;
  messages: ChatMessage[];
  images?: InputImage[];
  fast?: boolean;
}): Promise<string> {
  const { model, apiKey, system, messages, images = [], fast } = opts;
  let text: string | undefined;

  if (model.provider === "google") {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model.apiModel}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m, i) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [
            { text: m.content },
            ...(i === messages.length - 1 ? images.map((im) => ({ inline_data: { mime_type: im.mime, data: im.data } })) : []),
          ],
        })),
        generationConfig: { temperature: 0.8, ...(fast ? { thinkingConfig: { thinkingLevel: "low" } } : {}) },
      }),
    });
    if (!r.ok) await failure("google", r);
    const data = await r.json();
    // deno-lint-ignore no-explicit-any
    text = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("");
  } else {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model.apiModel,
        messages: [
          { role: "system", content: system },
          ...messages.map((m, i) => (i === messages.length - 1 && images.length
            ? { role: m.role, content: [{ type: "text", text: m.content }, ...images.map((im) => ({ type: "image_url", image_url: { url: `data:${im.mime};base64,${im.data}` } }))] }
            : m)),
        ],
      }),
    });
    if (!r.ok) await failure("openai", r);
    const data = await r.json();
    text = data.choices?.[0]?.message?.content;
  }

  if (!text?.trim()) throw new AiError("A IA não respondeu. Tente de novo.");
  return text.trim();
}
