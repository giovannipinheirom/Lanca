import { describe, expect, it } from "vitest";
import { contrast, darkVariant, luminance, onColor } from "./brandColor";

describe("cor da marca", () => {
  it("texto sobre a cor: branco no azul, escuro no amarelo", () => {
    expect(onColor("#0071e3")).toBe("#ffffff");
    expect(onColor("#ffd60a")).toBe("#1d1d1f");
    expect(onColor("sem cor")).toBe("#ffffff");
  });

  it("marca que já aparece no escuro fica igual", () => {
    expect(darkVariant("#0071E3")).toBe("#0071e3");
    expect(darkVariant("#ff4d1a")).toBe("#ff4d1a");
  });

  it("marca escura (abaixo de 3:1) clareia até ter contraste 4,5 com o fundo preto", () => {
    for (const hex of ["#000000", "#1d1d1f", "#0e0e0c", "#1a2b6d"]) {
      const v = darkVariant(hex);
      expect(v).not.toBe(hex);
      expect(contrast(luminance(v)!, 0)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("valor inválido volta como veio", () => {
    expect(darkVariant("azul")).toBe("azul");
  });
});
