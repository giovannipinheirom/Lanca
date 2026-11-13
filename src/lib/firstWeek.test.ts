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

describe("onboarding guiado por 1 oferta", () => {
  it("conta nova: começa pelo radar, 7 passos e todos até o anúncio no ar por fazer", () => {
    const s = firstWeekSteps([], [], true);
    expect(s.map((x) => x.id)).toEqual(["oferta", "dna", "criativo", "copy", "pagina", "portao", "no_ar"]);
    expect(s.every((x) => !x.done)).toBe(true);
    expect(s[0].href).toBe("/radar");
    expect(stepsToLive(s)).toBe(7);
  });

  it("sem o radar no plano, o primeiro passo é criar a oferta", () => {
    expect(firstWeekSteps([], [], false)[0]).toMatchObject({ title: "Crie sua primeira oferta", href: "/ofertas" });
  });

  it("cada ferramenta abre ligada à oferta e conta só o que foi gerado para ela", () => {
    const a = offer({ id: "a", fase: "analise", dna: fullDna });
    const s = firstWeekSteps([a], [gen({ offer_id: "a", tool_id: "criativos" }), gen({ offer_id: "a", tool_id: "copies" }), gen({ offer_id: "outra", tool_id: "paginas" })], true);
    expect(s.map((x) => x.done)).toEqual([true, true, true, true, false, false, false]);
    expect(s.find((x) => x.id === "pagina")?.href).toBe("/paginas?oferta=a");
    expect(stepsToLive(s)).toBe(3);
  });

  it("passar do G1 conclui o portão; em teste já está no ar", () => {
    expect(firstWeekSteps([offer({ fase: "modelagem" })], [], true).find((x) => x.id === "portao")?.done).toBe(true);
    expect(firstWeekSteps([offer({ fase: "em_teste" })], [], true).find((x) => x.id === "no_ar")?.done).toBe(true);
  });

  it("acompanha a oferta mais adiantada; arquivada não conta", () => {
    expect(focusOffer([offer({ id: "b", fase: "analise", created_at: "2026-11-11" }), offer({ id: "a", fase: "criacao" })])?.id).toBe("a");
    expect(focusOffer([offer({ archived_at: "2026-11-11" })])).toBeNull();
  });
});
