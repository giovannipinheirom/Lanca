import { describe, expect, it } from "vitest";
import { meterFill, nextMiningDate, radarSignal, type RadarOffer } from "./radar";

const base: RadarOffer = {
  offer_key: "1:x", oferta: "X", anunciante: "A", page_id: "1", nicho: "", link_ad_library: "", ultima_data: "2026-11-08",
  anuncios_ativos: 40, familias_vivas: null, variantes_14d: null, idade_dias: null, preco: null,
  anterior_data: null, anterior_ativos: null, variacao: null, variacao_pct: null, primeira_data: "2026-11-08", nova: false, sumiu: false,
};
const o = (p: Partial<RadarOffer>) => ({ ...base, ...p });

describe("radarSignal", () => {
  it("sumiu e nova vêm antes da variação", () => {
    expect(radarSignal(o({ sumiu: true, variacao: 30, variacao_pct: 300 })).kind).toBe("sumiu");
    expect(radarSignal(o({ nova: true })).kind).toBe("nova");
    expect(radarSignal(o({ nova: true })).hot).toBe(true);
  });
  it("subindo, caindo e estável pelo limite de 20%", () => {
    expect(radarSignal(o({ variacao: 56, variacao_pct: 133.3 })).kind).toBe("subindo");
    expect(radarSignal(o({ variacao: 8, variacao_pct: 20 })).kind).toBe("subindo");
    expect(radarSignal(o({ variacao: 5, variacao_pct: 19.9 })).kind).toBe("estavel");
    expect(radarSignal(o({ variacao: -10, variacao_pct: -25 })).kind).toBe("caindo");
    expect(radarSignal(o({ variacao: -10, variacao_pct: -25 })).hot).toBe(false);
  });
  it("subida a partir de zero conta como subindo", () => {
    expect(radarSignal(o({ variacao: 12, variacao_pct: null })).kind).toBe("subindo");
  });
  it("com uma leitura só: em teste quando metade ou mais é nova, senão 1ª leitura", () => {
    expect(radarSignal(o({ anuncios_ativos: 32, variantes_14d: 19 })).kind).toBe("em_teste");
    expect(radarSignal(o({ anuncios_ativos: 100, variantes_14d: 13 })).kind).toBe("primeira");
    expect(radarSignal(o({ anuncios_ativos: 100 })).kind).toBe("primeira");
  });
});

describe("meterFill", () => {
  it("escala por raiz e acende ao menos uma marca", () => {
    expect(meterFill(100, 100, 24)).toBe(24);
    expect(meterFill(25, 100, 24)).toBe(12);
    expect(meterFill(1, 10_000, 24)).toBe(1);
    expect(meterFill(0, 100, 24)).toBe(0);
    expect(meterFill(500, 100, 24)).toBe(24);
  });
});

describe("nextMiningDate", () => {
  it("vai para a próxima segunda ou quinta", () => {
    expect(nextMiningDate("2026-11-08")).toBe("2026-11-09"); // domingo -> segunda
    expect(nextMiningDate("2026-11-09")).toBe("2026-11-12"); // segunda -> quinta
    expect(nextMiningDate("2026-11-12")).toBe("2026-11-16"); // quinta -> segunda
  });
});
