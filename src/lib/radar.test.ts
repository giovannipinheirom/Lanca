import { describe, expect, it } from "vitest";
import { computeRadarOffers, offerKey, parseRadarCsv, periodChange, radarSeries, radarSummary, radarWhy, risingStreak, RADAR_HEADER, type RadarOffer, type RadarSnapshot } from "./radar";

const H = RADAR_HEADER.join(",");
const LINK = "https://www.facebook.com/ads/library/?id=1";
const today = new Date(2026, 10, 9);

describe("parseRadarCsv", () => {
  it("lê o exemplo do plano (seção 6)", () => {
    const { rows, errors } = parseRadarCsv(`${H}\n2026-11-09,Guia X,Página Y,123456,ansiedade infantil,58,4,21,38,14.90,${LINK}\n`, today);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ oferta: "Guia X", page_id: "123456", anuncios_ativos: 58, familias_vivas: 4, preco: 14.9 });
  });

  it("aceita colunas opcionais vazias, BOM e CRLF", () => {
    const { rows, errors } = parseRadarCsv(`${String.fromCharCode(0xfeff)}${H}\r\n2026-11-09,Guia X,Página Y,1,,3,,,,,${LINK}\r\n`, today);
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ nicho: "", familias_vivas: null, preco: null });
  });

  it("respeita campos entre aspas com vírgula", () => {
    const { rows } = parseRadarCsv(`${H}\n2026-11-09,"Guia X, edição 2","Página ""Y""",1,,3,,,,,${LINK}`, today);
    expect(rows[0].oferta).toBe("Guia X, edição 2");
    expect(rows[0].anunciante).toBe('Página "Y"');
  });

  it("recusa cabeçalho diferente e avisa do ponto e vírgula", () => {
    const r = parseRadarCsv(H.split(",").join(";"), today);
    expect(r.rows).toEqual([]);
    expect(r.errors[0].message).toMatch(/ponto e vírgula/);
  });

  it("aponta os erros por linha", () => {
    const csv = [
      H,
      `2026-11-10,Futura,P,1,,3,,,,,${LINK}`, // linha 2: futuro
      `2026-11-09,X,P,abc,,3,,,,,${LINK}`, // 3: page_id
      `2026-11-09,X,P,1,,3,,,,"14,90",${LINK}`, // 4: vírgula no preço
      `2026-11-09,X,P,1,,3,,,,,https://evil.com/x`, // 5: link
      `2026-11-09,X,P,1,,,,,,,${LINK}`, // 6: sem anúncios ativos
      `2026-11-09,Y,P,1,,3,,,,,${LINK}`, // 7: ok
      `2026-11-09, y ,P,1,,4,,,,,${LINK}`, // 8: repete Y na mesma data
      `2026-02-30,Z,P,1,,3,,,,,${LINK}`, // 9: data inválida
    ].join("\n");
    const { rows, errors } = parseRadarCsv(csv, today);
    expect(rows.map((r) => r.oferta)).toEqual(["Y"]);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4, 5, 6, 8, 9]);
    expect(errors[0].message).toMatch(/futuro/);
    expect(errors[2].message).toMatch(/ponto/);
    expect(errors[5].message).toMatch(/linha 7/);
  });
});

const snap = (data: string, oferta: string, page: string, ativos: number): RadarSnapshot => ({
  data, oferta, anunciante: "P", page_id: page, nicho: "n", anuncios_ativos: ativos, familias_vivas: null, variantes_14d: null,
  idade_dias: null, preco: null, link_ad_library: LINK, offer_key: offerKey(page, oferta),
});

describe("contas do radar", () => {
  const data = [
    snap("2026-11-02", "Guia X", "1", 20),
    snap("2026-11-05", "Guia X", "1", 40),
    snap("2026-11-05", "Sumida", "2", 12),
    snap("2026-11-05", "Caiu", "3", 30),
    snap("2026-11-09", "Guia X", "1", 60),
    snap("2026-11-09", "Nova", "4", 7),
    snap("2026-11-09", "Caiu", "3", 10),
  ];

  it("repete a view radar_offers", () => {
    const o = Object.fromEntries(computeRadarOffers(data).map((x) => [x.oferta, x]));
    expect(o["Guia X"]).toMatchObject({ variacao: 20, variacao_pct: 50, anterior_ativos: 40, primeira_data: "2026-11-02", nova: false, sumiu: false });
    expect(o["Nova"]).toMatchObject({ nova: true, variacao: null });
    expect(o["Sumida"].sumiu).toBe(true);
    expect(o["Caiu"].variacao_pct).toBe(-66.7);
  });

  it("resume os cards do topo", () => {
    const s = radarSummary(computeRadarOffers(data));
    expect(s.top?.oferta).toBe("Guia X");
    expect(s).toMatchObject({ entered: 1, fell: 1, gone: 1 });
  });

  it("monta as séries e a variação no período", () => {
    const series = radarSeries(data, "anuncios_ativos", [offerKey("1", "Guia X"), offerKey("4", "Nova")], "2026-11-05");
    expect(series.dates).toEqual(["2026-11-05", "2026-11-09"]);
    expect(series.lines[0].points).toEqual([40, 60]);
    expect(series.lines[1].points).toEqual([null, 7]);
    expect(periodChange(data).get(offerKey("1", "Guia X"))).toEqual({ first: 20, last: 60, delta: 40, pct: 200 });
  });

  it("a primeira mineração não marca nada como novo", () => {
    expect(computeRadarOffers([snap("2026-11-09", "A", "1", 5)])[0].nova).toBe(false);
  });
});

describe("por que esta oferta", () => {
  const base: RadarOffer = {
    offer_key: "1:x", oferta: "X", anunciante: "Y", page_id: "1", nicho: "", link_ad_library: "https://www.facebook.com/ads/library/?id=1",
    ultima_data: "2026-11-09", anuncios_ativos: 10, familias_vivas: null, variantes_14d: null, idade_dias: null, preco: null,
    anterior_data: null, anterior_ativos: null, variacao: null, variacao_pct: null, primeira_data: "2026-11-09", nova: false, sumiu: false,
  };

  it("conta as leituras seguidas de subida a partir da última", () => {
    expect(risingStreak([10, 20, 30, 45])).toBe(3);
    expect(risingStreak([50, 20, 30, 45])).toBe(2);
    expect(risingStreak([10, 20, null, 45])).toBe(0);
    expect(risingStreak([45])).toBe(0);
  });

  it("oferta subindo: leitura forte, só com fatos medidos e hipótese marcada", () => {
    const o = { ...base, anuncios_ativos: 60, variacao: 20, variacao_pct: 50, variantes_14d: 40, idade_dias: 36 };
    const w = radarWhy(o, [20, 40, 60]);
    expect(w.verdict).toBe("Vale olhar agora");
    expect(w.strong).toBe(true);
    expect(w.reasons.map((r) => r.text)).toEqual([
      "Subiu em 2 leituras seguidas",
      "+20 anúncios desde a leitura anterior (+50%)",
      "60 anúncios ativos ao mesmo tempo",
      "40 criativos novos em 14 dias: o anunciante parece estar testando e investindo",
      "No ar há 36 dias",
    ]);
    expect(w.reasons[3].kind).toBe("hipotese");
  });

  it("caindo vira alerta e esfriando; sumida fica fora do ar", () => {
    const w = radarWhy({ ...base, variacao: -8, variacao_pct: -40 }, [18, 10]);
    expect(w.verdict).toBe("Esfriando");
    expect(w.reasons[0]).toEqual({ kind: "alerta", text: "8 anúncios a menos desde a leitura anterior (−40%)" });
    expect(radarWhy({ ...base, sumiu: true }).verdict).toBe("Fora do ar");
  });

  it("primeira leitura sem sinais não inventa motivo", () => {
    const w = radarWhy(base, [10]);
    expect(w.verdict).toBe("Acompanhar");
    expect(w.reasons).toEqual([{ kind: "fato", text: "Só uma leitura até agora; a variação aparece na próxima mineração" }]);
  });

  it("muito nova ganha alerta", () => {
    expect(radarWhy({ ...base, idade_dias: 3 }).reasons).toContainEqual({ kind: "alerta", text: "Menos de uma semana no ar: cedo para concluir" });
  });
});
