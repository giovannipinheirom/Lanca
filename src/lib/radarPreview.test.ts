import { describe, expect, it } from "vitest";
import { previewAccess } from "./radarPreview";
import type { Tool } from "./types";

const tool = (id: Tool["id"], extra: Partial<Tool> = {}): Tool => ({
  id, name: id, description: "", enabled: true, coming_soon: false, credit_cost: 1, extra_credit_cost: 0, free_trials: 1,
  price_cents: null, checkout_url: null, included_credits: 0, recurring: false, pitch: "", sort: 0, ...extra,
});
const since = "2026-11-20T12:00:00.000Z";

describe("previewAccess (admin vendo como cliente do Radar)", () => {
  it("libera 1 uso e trava depois", () => {
    const tools = [tool("criativos"), tool("copies")];
    const gens = [{ tool_id: "criativos" as const, created_at: "2026-11-20T12:05:00.000Z" }];
    const acc = previewAccess(tools, gens, since);
    expect(acc.find((a) => a.tool_id === "criativos")).toMatchObject({ status: "locked", trials_left: 0 });
    expect(acc.find((a) => a.tool_id === "copies")).toMatchObject({ status: "trial", trials_left: 1 });
  });

  it("ignora gerações de antes de ligar (ou zerar) a prévia", () => {
    const acc = previewAccess([tool("criativos")], [{ tool_id: "criativos", created_at: "2026-11-19T10:00:00.000Z" }], since);
    expect(acc[0]).toMatchObject({ status: "trial", trials_left: 1 });
  });

  it("Editor de Vídeo livre e ferramenta desligada continua desligada", () => {
    const acc = previewAccess([tool("editor"), tool("slides", { coming_soon: true })], [], since);
    expect(acc[0].status).toBe("full");
    expect(acc[1].status).toBe("disabled");
  });
});
