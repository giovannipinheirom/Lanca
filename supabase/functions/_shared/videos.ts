// Vídeos (Fase 7): prompt do vídeo e chamadas ao Gemini Omni Flash pela Interactions API.
// A geração roda em segundo plano no Google (background: true): a função só inicia e depois consulta,
// para não esbarrar no limite de 150 s das Edge Functions.
import { AiError, type InputImage } from "./ai.ts";

const API = "https://generativelanguage.googleapis.com/v1beta/interactions";
const HEADERS = (apiKey: string) => ({ "x-goog-api-key": apiKey, "Content-Type": "application/json", "Api-Revision": "2026-05-20" });

export const STYLES: Record<string, string> = {
  cinematografico: "look de cinema, lentes anamórficas, movimentos de câmera suaves, color grading cinematográfico",
  hiperrealista: "hiper-realista, como filmagem real de câmera, detalhes e iluminação naturais",
  ugc: "estilo UGC/vlog: gravado com celular na mão (selfie), casual, autêntico, luz ambiente, a pessoa fala direto para a câmera",
  comercial: "comercial de TV: produto em destaque, luz de estúdio, enquadramentos limpos e bem compostos",
  cyberpunk: "cyberpunk: neon, cidade futurista, alto contraste, reflexos",
  sonhador: "sonhador: luz suave e etérea, leve câmera lenta, tons pastel",
  documentario: "documentário: observacional, naturalista, câmera discreta",
};

export const VOICES: Record<string, string> = {
  sarah: "voz feminina jovem, suave e acolhedora",
  laura: "voz feminina adulta, animada e expressiva",
  alice: "voz feminina adulta, confiante e clara, tom profissional",
  lily: "voz feminina jovem, calma e delicada",
  matilda: "voz feminina adulta, calorosa e amigável",
  jessica: "voz feminina jovem, descontraída e divertida",
  george: "voz masculina adulta, grave e firme",
  charlie: "voz masculina jovem, natural e descontraída",
};

const EMOTIONS: Record<string, string> = {
  neutro: "tom neutro", animado: "tom animado e enérgico", serio: "tom sério", sussurro: "sussurrando",
  dramatico: "tom dramático", alegre: "tom alegre, sorrindo", triste: "tom triste e emotivo",
};

const LANGS: Record<string, string> = { "pt-BR": "português do Brasil", en: "inglês", es: "espanhol" };

export interface VideoParams {
  mode: string;
  description: string;
  style: string;
  aspect: "9:16" | "16:9";
  resolution: "720p" | "1080p";
  script: string;
  language: string;
  emotion: string;
  voice: string;
  ambience: string;
}

export function cleanParams(raw: Record<string, unknown>): VideoParams {
  const s = (k: string, max: number) => String(raw[k] ?? "").trim().slice(0, max);
  return {
    mode: ["texto", "influencer", "imagem", "ugc", "storyboard"].includes(s("mode", 20)) ? s("mode", 20) : "texto",
    description: s("description", 3000),
    style: STYLES[s("style", 30)] ? s("style", 30) : "hiperrealista",
    aspect: s("aspect", 10) === "16:9" ? "16:9" : "9:16",
    resolution: s("resolution", 10) === "1080p" ? "1080p" : "720p",
    script: s("script", 600),
    language: LANGS[s("language", 10)] ? s("language", 10) : "pt-BR",
    emotion: EMOTIONS[s("emotion", 20)] ? s("emotion", 20) : "neutro",
    voice: VOICES[s("voice", 20)] ? s("voice", 20) : "",
    ambience: s("ambience", 500),
  };
}

export function videoPrompt(p: VideoParams, extra: { refCount: number; hasImage: boolean; influencer?: { name: string; dna: Record<string, unknown> } }) {
  const parts = [
    `Vídeo de aproximadamente 8 segundos, formato ${p.aspect === "9:16" ? "vertical 9:16" : "horizontal 16:9"}.`,
    `Cena: ${p.description}`,
    `Estilo visual: ${STYLES[p.style]}.`,
  ];
  if (extra.influencer) {
    const d = extra.influencer.dna;
    parts.push(`Personagem principal: ${extra.influencer.name}, a MESMA pessoa das imagens de referência (rosto idêntico). ${String(d.descricao_visual ?? "")}`);
  } else if (extra.refCount) {
    parts.push("Mantenha fiel a pessoa/objeto das imagens de referência.");
  }
  if (extra.hasImage) parts.push("Use a imagem enviada como primeiro quadro e anime a partir dela, mantendo pessoas, objetos e cenário.");
  if (p.script) {
    parts.push(`Fala (áudio com diálogo, em ${LANGS[p.language]}, ${EMOTIONS[p.emotion]}${p.voice ? `, ${VOICES[p.voice]}` : ""}, sincronia labial natural): "${p.script}"`);
  } else {
    parts.push("Sem diálogo.");
  }
  parts.push(p.ambience ? `Som: ${p.ambience}.` : "Som ambiente natural coerente com a cena.");
  parts.push("Sem legendas, sem textos na tela, sem marca d'água. Pessoas adultas.");
  return parts.join("\n");
}

export function scriptSystem(language: string) {
  return `Você escreve falas curtas para vídeos de 8 segundos (anúncios, UGC, reels) em ${LANGS[language] ?? LANGS["pt-BR"]}. Até 22 palavras, natural de falar em voz alta, com gancho e CTA quando fizer sentido. Responda só com a fala, sem aspas e sem explicações.`;
}

// Inicia a geração em segundo plano e devolve o id da interação.
// Refinar/estender (task edit/extend): o vídeo anterior vai no input. O Omni recusa
// previous_interaction_id e aspect_ratio junto com a tarefa (testado em 29/10/2026);
// a proporção vem do próprio vídeo, e a extensão devolve o vídeo inteiro (8 s + 8 s).
export async function omniStart(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  images: InputImage[];
  aspect: string;
  resolution: string;
  video?: InputImage;
  task?: "edit" | "extend";
}) {
  const parts = [
    ...(opts.video ? [{ type: "video", data: opts.video.data, mime_type: opts.video.mime }] : []),
    ...opts.images.map((im) => ({ type: "image", data: im.data, mime_type: im.mime })),
  ];
  const input = parts.length ? [...parts, { type: "text", text: opts.prompt }] : opts.prompt;
  const r = await fetch(API, {
    method: "POST",
    headers: HEADERS(opts.apiKey),
    body: JSON.stringify({
      model: opts.model,
      input,
      background: true,
      response_format: opts.task ? { type: "video", resolution: opts.resolution } : { type: "video", aspect_ratio: opts.aspect, resolution: opts.resolution },
      ...(opts.task ? { generation_config: { video_config: { task: opts.task } } } : {}),
    }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.id) {
    console.error("omni start", r.status, JSON.stringify(data).slice(0, 800));
    if (r.status === 401 || r.status === 403) throw new AiError("A chave de API foi recusada pelo provedor. Confira a chave cadastrada.");
    if (r.status === 429) throw new AiError("Limite de uso da API de vídeo atingido. Aguarde um pouco ou confira o saldo da conta no Google.");
    throw new AiError(`O provedor de vídeo respondeu com erro (${r.status}). Tente de novo.`);
  }
  return String(data.id);
}

// Procura o vídeo na resposta (inline base64 ou link de arquivo)
// deno-lint-ignore no-explicit-any
function findVideo(node: any): { data?: string; uri?: string; mime: string } | null {
  if (!node || typeof node !== "object") return null;
  const mime = String(node.mime_type ?? node.mimeType ?? "");
  if ((node.type === "video" || mime.startsWith("video/")) && (node.data || node.uri)) return { data: node.data, uri: node.uri, mime: mime || "video/mp4" };
  for (const v of Object.values(node)) {
    const found = findVideo(v);
    if (found) return found;
  }
  return null;
}

// Motivo da falha em linguagem do cliente. O Omni devolve o erro em `errors` (lista); INVALID_ARGUMENT
// acontece principalmente com rosto de pessoa real conhecida nas referências (testado em 23/10/2026)
// deno-lint-ignore no-explicit-any
function failureReason(data: any) {
  const e = Array.isArray(data?.errors) ? data.errors[0] : data?.error;
  if (!e) return undefined;
  console.error("omni falhou", JSON.stringify(e).slice(0, 300));
  if (String(e.code ?? e.status ?? "").includes("INVALID_ARGUMENT")) {
    return "o Google recusou este vídeo. Isso acontece principalmente quando as fotos ou o texto mostram uma pessoa real conhecida (famosos, personagens de atores) ou conteúdo fora das regras. Use um influencer com rosto original ou mude a descrição";
  }
  return String(e.message ?? "erro no provedor de vídeo");
}

export async function omniStatus(apiKey: string, id: string): Promise<{ status: string; bytes?: Uint8Array; error?: string }> {
  const r = await fetch(`${API}/${encodeURIComponent(id)}`, { headers: HEADERS(apiKey) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error("omni status", r.status, JSON.stringify(data).slice(0, 500));
    return { status: r.status === 404 ? "failed" : "in_progress", error: failureReason(data) };
  }
  const status = String(data.status ?? "in_progress");
  if (status !== "completed") return { status, error: failureReason(data) };
  // Só a resposta do modelo: em refinar/estender o vídeo enviado também volta nos passos (user_input)
  const outputs = Array.isArray(data.steps) ? data.steps.filter((s: { type?: string }) => s.type === "model_output") : [];
  const video = findVideo(outputs.length ? outputs[outputs.length - 1] : data.outputs ?? data);
  if (!video) return { status: "failed", error: "O provedor não devolveu o vídeo." };
  if (video.data) return { status, bytes: Uint8Array.from(atob(video.data), (c) => c.charCodeAt(0)) };
  const file = await fetch(video.uri!.includes("alt=media") ? video.uri! : `${video.uri}${video.uri!.includes("?") ? "&" : "?"}alt=media`, { headers: { "x-goog-api-key": apiKey } });
  if (!file.ok) return { status: "in_progress" };
  return { status, bytes: new Uint8Array(await file.arrayBuffer()) };
}
