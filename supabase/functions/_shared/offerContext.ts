// Contexto da oferta nos prompts (plano, seções 4 e 14.5): quando uma ferramenta ou ação de IA é usada de dentro de
// uma oferta, o servidor junta o DNA dela, os padrões aprendidos (do cliente e os globais) e a base de conhecimento
// do OS. Também liga a geração à oferta (offer_id) e registra a hipótese que o criativo declara.
import type { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { ANTI_GENERIC } from "./style.ts";

export interface OfferRow {
  id: string;
  user_id: string;
  nome: string;
  fase: string;
  dna: Record<string, string>;
  economics: Record<string, number | null>;
  radar_ref: Record<string, unknown> | null;
}

export interface HypothesisInput {
  angulo?: string;
  consciencia?: string;
  hipotese?: string;
  refutada_se?: string;
}

const DNA_LABELS: Record<string, string> = {
  produto: "Produto", promessa: "Promessa", avatar: "Avatar", dor: "Dor", desejo: "Desejo", mecanismo: "Mecanismo",
  consciencia: "Nível de consciência", angulo: "Ângulo principal", tom: "Tom", provas: "Provas que existem",
  objecoes: "Objeções", nicho: "Nicho",
  // Exemplos reais de texto do cliente: a IA imita o jeito, não as frases
  voz: "Voz do autor (exemplos reais; escreva no mesmo jeito, sem copiar as frases)",
};

/** Oferta do próprio usuário, ou null (nunca devolve a de outro). */
export async function loadOffer(db: SupabaseClient, userId: string, offerId: unknown): Promise<OfferRow | null> {
  if (typeof offerId !== "string" || !/^[0-9a-f-]{36}$/i.test(offerId)) return null;
  const { data } = await db.from("offers").select("id, user_id, nome, fase, dna, economics, radar_ref").eq("id", offerId).eq("user_id", userId).maybeSingle();
  return (data as OfferRow | null) ?? null;
}

export function dnaBlock(o: OfferRow) {
  const lines = Object.entries(DNA_LABELS)
    .map(([k, label]) => (String(o.dna?.[k] ?? "").trim() ? `- ${label}: ${String(o.dna[k]).trim().slice(0, k === "voz" ? 4000 : 1500)}` : null))
    .filter(Boolean);
  return `OFERTA: ${o.nome}\n${lines.length ? lines.join("\n") : "- (DNA ainda vazio)"}`;
}

async function patternsBlock(db: SupabaseClient, userId: string) {
  const { data } = await db.from("patterns").select("tipo, texto").eq("ativo", true).or(`user_id.eq.${userId},user_id.is.null`)
    .order("created_at", { ascending: false }).limit(15);
  if (!data?.length) return "";
  const win = data.filter((p) => p.tipo === "vitoria").map((p) => `- ${p.texto}`);
  const loss = data.filter((p) => p.tipo === "fracasso").map((p) => `- ${p.texto}`);
  return [
    "PADRÕES APRENDIDOS EM OFERTAS ANTERIORES",
    win.length ? `O que ganhou:\n${win.join("\n")}` : "",
    loss.length ? `O que perdeu (evite):\n${loss.join("\n")}` : "",
  ].filter(Boolean).join("\n");
}

export async function knowledgeBlock(db: SupabaseClient, keys?: string[]) {
  let q = db.from("knowledge_docs").select("titulo, conteudo").eq("ativo", true).order("sort");
  if (keys?.length) q = q.in("key", keys);
  const { data } = await q;
  const text = (data ?? []).map((d) => `## ${d.titulo}\n${String(d.conteudo).trim()}`).join("\n\n");
  return text ? `BASE DE CONHECIMENTO DO MÉTODO\n${text.slice(0, 12000)}` : "";
}

/** Bloco completo para prompts de texto: DNA, padrões e base de conhecimento. */
export async function offerContext(db: SupabaseClient, userId: string, offer: OfferRow) {
  const [patterns, knowledge] = await Promise.all([patternsBlock(db, userId), knowledgeBlock(db)]);
  return [
    "CONTEXTO DA OFERTA (use para escrever; não invente nada que não esteja aqui)",
    dnaBlock(offer),
    patterns,
    knowledge,
    ANTI_GENERIC,
  ].filter(Boolean).join("\n\n");
}

/** Versão curta para prompts de imagem e vídeo: só o que orienta o visual. */
export function offerVisualNote(o: OfferRow) {
  const pick = ["promessa", "avatar", "dor", "angulo", "tom", "nicho"]
    .map((k) => (String(o.dna?.[k] ?? "").trim() ? `${DNA_LABELS[k]}: ${String(o.dna[k]).trim().slice(0, 300)}` : null))
    .filter(Boolean);
  return pick.length
    ? `\n\nContexto da oferta "${o.nome}" (oriente o visual por ele; não escreva números, depoimentos ou selos que não foram pedidos): ${pick.join(" · ")}`
    : "";
}

function cleanHypothesis(h: unknown): HypothesisInput | null {
  if (!h || typeof h !== "object") return null;
  const x = h as Record<string, unknown>;
  const hipotese = String(x.hipotese ?? "").trim().slice(0, 1000);
  if (!hipotese) return null;
  return {
    hipotese,
    angulo: String(x.angulo ?? "").trim().slice(0, 300),
    consciencia: String(x.consciencia ?? "").trim().slice(0, 40),
    refutada_se: String(x.refutada_se ?? "").trim().slice(0, 500),
  };
}

/**
 * Liga a geração à oferta e grava a hipótese do criativo (se veio). Devolve a oferta, ou null se o offer_id não for
 * do usuário — nesse caso a geração segue sem contexto, como uma ferramenta solta.
 */
export async function attachOffer(db: SupabaseClient, generationId: string, userId: string, offerId: unknown, hypothesis: unknown) {
  const offer = await loadOffer(db, userId, offerId);
  if (!offer) return null;
  let hypothesisId: string | null = null;
  // Hipótese já registrada (um lote de criativos aponta para a mesma): só liga se for desta oferta
  const existingId = hypothesis && typeof hypothesis === "object" ? (hypothesis as Record<string, unknown>).id : null;
  if (typeof existingId === "string") {
    const { data } = await db.from("hypotheses").select("id").eq("id", existingId).eq("offer_id", offer.id).eq("user_id", userId).maybeSingle();
    hypothesisId = data?.id ?? null;
  }
  const h = hypothesisId ? null : cleanHypothesis(hypothesis);
  if (h) {
    const { data } = await db.from("hypotheses").insert({ offer_id: offer.id, user_id: userId, generation_id: generationId, ...h }).select("id").single();
    hypothesisId = data?.id ?? null;
  }
  await db.from("generations").update({ offer_id: offer.id, hypothesis_id: hypothesisId }).eq("id", generationId);
  return offer;
}
