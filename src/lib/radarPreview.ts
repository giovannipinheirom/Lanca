import type { Generation, Tool, ToolAccess, ToolId } from "./types";

// Prévia do cliente Lança Radar na conta do admin (pedido do Giovanni, 20/11/2026): cada ferramenta de IA libera
// 1 uso e depois mostra o cadeado, como para quem assina só o radar. Conta só as gerações feitas depois de ligar
// a prévia (ou de zerar). O Editor de Vídeo fica livre, como no plano Radar (0029: não conta como uso).

export const PREVIEW_FREE_USES = 1;
const FREE_IN_RADAR: ToolId[] = ["editor"];

export interface RadarPreviewState {
  on: boolean;
  since: string; // ISO: a partir de quando os usos contam
}

const key = (userId: string) => `hubia-radar-preview:${userId}`;

/** Ligada por padrão na primeira vez (o admin pediu para ver o cadeado); depois vale o que ele escolheu. */
export function readRadarPreview(userId: string, now = new Date()): RadarPreviewState {
  try {
    const raw = localStorage.getItem(key(userId));
    if (raw) {
      const v = JSON.parse(raw) as Partial<RadarPreviewState>;
      if (typeof v.on === "boolean" && typeof v.since === "string") return { on: v.on, since: v.since };
    }
  } catch { /* sem armazenamento ou valor estragado: volta ao padrão */ }
  const first = { on: true, since: now.toISOString() };
  writeRadarPreview(userId, first); // guarda o início para os usos não zerarem a cada recarga
  return first;
}

export function writeRadarPreview(userId: string, s: RadarPreviewState) {
  try { localStorage.setItem(key(userId), JSON.stringify(s)); } catch { /* sem armazenamento: vale só nesta sessão */ }
}

/** Acesso de cada ferramenta como o cliente do Radar veria: 1 uso grátis, depois cadeado. */
export function previewAccess(tools: Tool[], gens: Pick<Generation, "tool_id" | "created_at">[], since: string): ToolAccess[] {
  const from = Date.parse(since);
  return tools.map((t) => {
    if (!t.enabled || t.coming_soon) return { tool_id: t.id, status: "disabled", trials_left: 0 };
    if (FREE_IN_RADAR.includes(t.id)) return { tool_id: t.id, status: "full", trials_left: 0 };
    const used = gens.filter((g) => g.tool_id === t.id && Date.parse(g.created_at) >= from).length;
    const left = Math.max(0, PREVIEW_FREE_USES - used);
    return { tool_id: t.id, status: left > 0 ? "trial" : "locked", trials_left: left };
  });
}
