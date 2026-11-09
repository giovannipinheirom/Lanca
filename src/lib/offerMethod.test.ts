import { describe, expect, it } from "vitest";
import { dnaCompleteness, gateAdvice, gateFor, nextPhase, PHASES } from "./offerMethod";

describe("fases e portões", () => {
  it("segue a ordem da seção 4", () => {
    expect(PHASES.map((p) => p.id)).toEqual(["analise", "modelagem", "criacao", "pre_lancamento", "em_teste", "decisao", "encerrada"]);
    expect(nextPhase("analise")).toBe("modelagem");
    expect(nextPhase("encerrada")).toBeNull();
  });

  it("pede o portão certo em cada passagem", () => {
    expect(gateFor("analise", "modelagem")?.id).toBe("G1");
    expect(gateFor("modelagem", "criacao")?.id).toBe("G2");
    expect(gateFor("criacao", "pre_lancamento")).toBeNull();
    expect(gateFor("pre_lancamento", "em_teste")?.id).toBe("G3");
    expect(gateFor("em_teste", "decisao")).toBeNull();
    expect(gateFor("decisao", "encerrada")?.id).toBe("G4");
    expect(gateFor("analise", "encerrada")).toBeNull(); // matar cedo não pede portão, só o motivo
  });

  it("voltar de fase não pede portão", () => {
    expect(gateFor("criacao", "modelagem")).toBeNull();
  });

  it("recomenda, sem decidir pelo cliente", () => {
    const g = gateFor("analise", "modelagem")!;
    expect(gateAdvice(g.items.map((i) => ({ ...i, ok: true }))).pass).toBe(true);
    const half = gateAdvice(g.items.map((i, n) => ({ ...i, ok: n < 2 })));
    expect(half).toMatchObject({ pass: false, missing: 3 });
  });
});

describe("DNA", () => {
  it("mede quanto da ficha está preenchido", () => {
    expect(dnaCompleteness({})).toBe(0);
    expect(dnaCompleteness({ promessa: "x", avatar: "  ", tom: "Direto" })).toBeCloseTo(2 / 12);
  });
});
