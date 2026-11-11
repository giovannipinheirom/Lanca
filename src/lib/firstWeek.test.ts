import { describe, expect, it } from "vitest";
import { firstWeekSteps, focusOffer, stepsToLive } from "./firstWeek";
import type { Generation, Offer } from "./types";

const offer = (o: Partial<Offer>): Offer => ({
  id: "o1", user_id: "u", nome: "Oferta", fase: "analise", origem: "radar", radar_ref: null, dna: {}, economics: {} as Offer["economics"],
  prelaunch: {} as Offer["prelaunch"], archived_at: null, created_at: "2026-11-10", updated_at: "2026-11-10", ...o,
});
const gen = (g: Partial<Generation>): Generation => ({
  id: "g", user_id: "u", tool_id: "criativos", title: "", kind: "image", file_url: null, thumb_url: null, mode: "plan", credits_spent: 1,
  saved: false, hidden: false, created_at: "2026-11-10", ...g,
});
const fullDna = { produto: "a", promessa: "b", avatar: "c", dor: "d", desejo: "e", mecanismo: "f", angulo: "g" };

describe("primeira semana", () => {
  it("conta nova: tudo por fazer, 4 passos até o ar, começando pelo radar", () => {
    const s = firstWeekSteps([], [], true);
    expect(s.map((x) => x.done)).toEqual([false, false, false, false, false]);
    expect(s[0].href).toBe("/radar");
    expect(stepsToLive(s)).toBe(4);
  });

  it("sem o radar no plano, o primeiro passo é criar a oferta", () => {
    expect(firstWeekSteps([], [], false)[0]).toMatchObject({ title: "Crie sua primeira oferta", href: "/ofertas" });
  });

  it("acompanha a oferta mais adiantada e lê o progresso dela", () => {
    const a = offer({ id: "a", fase: "criacao", dna: fullDna });
    const b = offer({ id: "b", fase: "analise", created_at: "2026-11-11" });
    expect(focusOffer([b, a])?.id).toBe("a");
    const s = firstWeekSteps([a, b], [gen({ offer_id: "a", tool_id: "copies" }), gen({ offer_id: "b" })], true);
    expect(s.map((x) => x.done)).toEqual([true, true, true, false, false]);
    expect(s[3].href).toBe("/ofertas/a?aba=pre_lancamento");
    expect(stepsToLive(s)).toBe(1);
  });

  it("gerar fora da oferta não conta como anúncio dela; em teste já está no ar", () => {
    const a = offer({ id: "a", fase: "em_teste", dna: fullDna });
    const s = firstWeekSteps([a], [gen({ offer_id: null })], true);
    expect(s.find((x) => x.id === "anuncio")?.done).toBe(false);
    expect(s.find((x) => x.id === "no_ar")?.done).toBe(true);
  });

  it("oferta arquivada não conta", () => {
    expect(focusOffer([offer({ archived_at: "2026-11-11" })])).toBeNull();
  });
});
