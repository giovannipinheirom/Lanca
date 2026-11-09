import { describe, expect, it } from "vitest";
import { computeMetrics, metricsByAd, netPerSale, type MetricRow } from "./economics";
import { guessMapping, parseCsv, parseDate, parseNumber, toMetricRows } from "./metricsCsv";

const row = (p: Partial<MetricRow>): MetricRow => ({
  fonte: "gerenciador", data: "2026-11-05", anuncio: "AD1", gasto: 0, impressoes: 0, cliques: 0, checkouts: 0, vendas: 0, receita: 0, ...p,
});

describe("economia (seção 14.8)", () => {
  it("receita líquida por venda = ticket − taxa % − taxa fixa − imposto", () => {
    expect(netPerSale(20, { taxa_pct: 0.1, taxa_fixa: 1, imposto_pct: 0.05 })).toBeCloseTo(16);
  });

  it("calcula as métricas do teste", () => {
    const m = computeMetrics([
      row({ gasto: 100, impressoes: 10000, cliques: 200, checkouts: 20, vendas: 8, receita: 200 }),
    ], { taxa_pct: 0.1, taxa_fixa: 1, margem_desejada: 0.3 });
    expect(m).toMatchObject({ cpc: 0.5, ctr: 0.02, conv_checkout: 0.4, cpa: 12.5, roas: 2, aov: 25 });
    expect(m.receita_liquida_venda).toBe(21.5); // 25 − 2,5 − 1
    expect(m.cpa_equilibrio).toBe(21.5);
    expect(m.cpa_alvo).toBe(15.05);
    expect(m.roas_equilibrio).toBe(1.16);
    expect(m.lucro).toBe(72); // 8 × 21,5 − 100
    expect(m.dados_suficientes).toBe(true);
  });

  it("usa o preço da oferta antes de existir venda e decide pelo gasto mínimo", () => {
    const pouco = computeMetrics([row({ gasto: 20, cliques: 50 })], { preco: 19.9 });
    expect(pouco.aov).toBe(19.9);
    expect(pouco.dados_suficientes).toBe(false); // gasto mínimo = 2 × CPA de equilíbrio ≈ 33,8
    const muito = computeMetrics([row({ gasto: 60, cliques: 150 })], { preco: 19.9 });
    expect(muito.dados_suficientes).toBe(true);
    expect(muito.lucro).toBe(-60);
  });

  it("vendas e receita da Utmify valem mais que as do pixel", () => {
    const m = computeMetrics([
      row({ gasto: 100, cliques: 100, vendas: 3, receita: 60 }),
      row({ fonte: "utmify", vendas: 5, receita: 110, checkouts: 12 }),
    ]);
    expect(m).toMatchObject({ gasto: 100, vendas: 5, receita: 110, checkouts: 12, fonte_vendas: "utmify" });
  });

  it("separa por anúncio, do maior gasto para o menor", () => {
    const ads = metricsByAd([row({ anuncio: "A", gasto: 10 }), row({ anuncio: "B", gasto: 30 }), row({ anuncio: "A", data: "2026-11-06", gasto: 5 })]);
    expect(ads.map((a) => [a.anuncio, a.gasto])).toEqual([["B", 30], ["A", 15]]);
  });
});

describe("CSV do Gerenciador e da Utmify", () => {
  it("lê números e datas nos formatos brasileiro e americano", () => {
    expect(parseNumber("R$ 1.234,56")).toBe(1234.56);
    expect(parseNumber("1,234.56")).toBe(1234.56);
    expect(parseNumber("12,5")).toBe(12.5);
    expect(parseNumber("")).toBe(0);
    expect(parseNumber("abc")).toBeNull();
    expect(parseDate("05/11/2026 14:00")).toBe("2026-11-05");
    expect(parseDate("2026-11-05")).toBe("2026-11-05");
  });

  it("reconhece as colunas do Gerenciador em português e soma o mesmo dia e anúncio", () => {
    const csv = [
      "Início dos relatórios;Nome do anúncio;Valor usado (BRL);Impressões;Cliques no link;Finalizações de compra iniciadas;Compras;Valor de conversão de compras",
      "2026-11-05;Gancho medo;45,10;3.200;61;9;3;59,70",
      "2026-11-05;Gancho medo;4,90;300;5;1;0;0",
      "2026-11-06;Gancho prova;30;2.000;40;;1;19,90",
      "Total;;80,00;5.500;106;10;4;79,60",
    ].join("\n");
    const table = parseCsv(csv);
    const map = guessMapping(table[0]);
    expect(Object.keys(map).sort()).toEqual(["anuncio", "checkouts", "cliques", "data", "gasto", "impressoes", "receita", "vendas"]);
    const r = toMetricRows(table, map, "gerenciador");
    expect(r.errors).toEqual([]);
    expect(r.skipped).toBe(1);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]).toMatchObject({ data: "2026-11-05", anuncio: "Gancho medo", gasto: 50, impressoes: 3500, cliques: 66, checkouts: 10, vendas: 3, receita: 59.7 });
  });

  it("aponta a linha com número inválido", () => {
    const table = parseCsv("Dia,Valor gasto,Vendas\n05/11/2026,abc,1\n06/11/2026,10,2");
    const r = toMetricRows(table, guessMapping(table[0]), "utmify");
    expect(r.errors).toEqual([{ line: 2, message: expect.stringMatching(/valor gasto/) }]);
    expect(r.rows).toHaveLength(1);
  });
});
