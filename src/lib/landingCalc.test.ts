import { describe, expect, it } from "vitest";
import { calcOffer, parseBr, PLATFORMS } from "./landingCalc";

const hotmart = PLATFORMS[0];
const base = { preco: 27, bump: 0, bumpTake: 0, upsell: 0, upsellTake: 0, pct: hotmart.pct, fixa: hotmart.fixa, imposto: 0 };

describe("calcOffer", () => {
  it("produto de R$ 27 na Hotmart: sobra R$ 21,84 e o ROAS de empate é 1,24 (exemplo do estudo de caso)", () => {
    const r = calcOffer(base);
    expect(r.cpaMaximo).toBe(21.84);
    expect(r.cpaFrente).toBe(21.84);
    expect(r.roasEmpate).toBe(1.24);
  });

  it("bump de R$ 17 aceito por 20% leva o CPA máximo para R$ 24,90 (mesma transação, sem nova taxa fixa)", () => {
    const r = calcOffer({ ...base, bump: 17, bumpTake: 0.2 });
    expect(r.ticket).toBe(30.4);
    expect(r.cpaMaximo).toBe(24.9);
    expect(r.roasEmpate).toBe(1.22);
    expect(r.cpaFrente).toBe(21.84);
  });

  it("upsell é outra transação e paga a taxa fixa de novo, ponderado por quem compra", () => {
    const r = calcOffer({ ...base, upsell: 47, upsellTake: 0.1 });
    // 21,84 + 0,1 × (47 − 4,653 − 2,49)
    expect(r.cpaMaximo).toBe(25.82);
  });

  it("imposto sai do faturamento", () => {
    expect(calcOffer({ ...base, imposto: 0.06 }).cpaMaximo).toBe(20.22);
  });

  it("sem preço ou com taxas maiores que o preço, não há CPA máximo", () => {
    expect(calcOffer({ ...base, preco: 0 }).cpaMaximo).toBeNull();
    expect(calcOffer({ ...base, preco: 2 }).cpaMaximo).toBeNull();
    expect(calcOffer({ ...base, preco: 2 }).roasEmpate).toBeNull();
  });

  it("fração acima de 100% e valores negativos são limitados", () => {
    expect(calcOffer({ ...base, bump: 10, bumpTake: 5 }).ticket).toBe(37);
    expect(calcOffer({ ...base, bump: -10, bumpTake: 0.5 }).ticket).toBe(27);
  });
});

describe("parseBr", () => {
  it("lê número em português", () => {
    expect(parseBr("27,90")).toBe(27.9);
    expect(parseBr("R$ 1.234,5")).toBe(1234.5);
    expect(parseBr("20%")).toBe(20);
    expect(parseBr("19.9")).toBe(19.9);
    expect(parseBr("")).toBe(0);
    expect(parseBr("abc")).toBe(0);
  });
});
