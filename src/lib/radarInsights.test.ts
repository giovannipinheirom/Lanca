import { describe, expect, it } from "vitest";
import { computeRadarOffers, offerKey, parseRadarCsv, RADAR_HEADER_FULL, type RadarSnapshot } from "./radar";
import { applyFilters, nicheTrends, offerHistory, panelOffers, pointsByKey, sortOffers, watchChanges, watchSummary, weeklyPicks } from "./radarInsights";

const LINK = "https://www.facebook.com/ads/library/?id=1";
const snap = (data: string, oferta: string, nicho: string, ativos: number, extra: Partial<RadarSnapshot> = {}): RadarSnapshot => ({
  data, oferta, anunciante: "A", page_id: oferta.length.toString(), nicho, anuncios_ativos: ativos, familias_vivas: null,
  variantes_14d: null, idade_dias: 30, preco: 19.9, link_ad_library: LINK, offer_key: offerKey(oferta.length.toString(), oferta), ...extra,
});
// 3 leituras: Guia sobe sempre, Jejum cai, Receita entra na última, Planilha some
const SNAPS: RadarSnapshot[] = [
  snap("2026-11-02", "Guia", "ansiedade", 10), snap("2026-11-05", "Guia", "ansiedade", 20, { preco: 24.9 }), snap("2026-11-09", "Guia", "ansiedade", 40, { preco: 24.9, variantes_14d: 25 }),
  snap("2026-11-02", "Jejum21", "emagrecimento", 50), snap("2026-11-05", "Jejum21", "emagrecimento", 45), snap("2026-11-09", "Jejum21", "emagrecimento", 30, { idade_dias: 90 }),
  snap("2026-11-09", "Receitas", "emagrecimento", 25, { idade_dias: 3 }),
  snap("2026-11-02", "Planilha", "finanças", 8), snap("2026-11-05", "Planilha", "finanças", 8),
];
const offers = computeRadarOffers(SNAPS);
const { points } = pointsByKey(SNAPS);
const key = (o: string) => offerKey(o.length.toString(), o);

describe("radar completo", () => {
  it("histórico de uma oferta: leitura por leitura, pico, alta total, sequência e mudança de preço", () => {
    const h = offerHistory(SNAPS, key("Guia"));
    expect(h.rows.map((r) => r.anuncios_ativos)).toEqual([10, 20, 40]);
    expect(h.rows.map((r) => r.delta)).toEqual([null, 10, 20]);
    expect(h.rows[2].pct).toBe(100);
    expect(h).toMatchObject({ readings: 3, first: "2026-11-02", last: "2026-11-09", peak: { value: 40, data: "2026-11-09" }, totalDelta: 30, totalPct: 300, streak: 2, priceChanges: 1 });
    const p = offerHistory(SNAPS, key("Planilha"));
    expect(p.rows[2].present).toBe(false);
    expect(p.readings).toBe(2);
  });

  it("painéis prontos", () => {
    expect(panelOffers(offers, "subindo").map((o) => o.oferta)).toEqual(["Guia"]);
    expect(panelOffers(offers, "novas").map((o) => o.oferta)).toEqual(["Receitas"]);
    expect(panelOffers(offers, "esfriando").map((o) => o.oferta)).toEqual(["Jejum21"]);
    expect(panelOffers(offers, "sumiram").map((o) => o.oferta)).toEqual(["Planilha"]);
    expect(panelOffers(offers, "tempo")[0].oferta).toBe("Jejum21");
    expect(panelOffers(offers, "testadas").map((o) => o.oferta)).toEqual(["Guia"]);
    expect(panelOffers(offers, "todas").at(-1)?.oferta).toBe("Planilha");
  });

  it("filtros: nicho, preço, mínimo de anúncios, idade e leituras seguidas subindo", () => {
    expect(applyFilters(offers, { nicho: "emagrecimento" }, points).map((o) => o.oferta).sort()).toEqual(["Jejum21", "Receitas"]);
    expect(applyFilters(offers, { precoMin: 20 }, points).map((o) => o.oferta)).toEqual(["Guia"]);
    expect(applyFilters(offers, { minAnuncios: 26 }, points).map((o) => o.oferta).sort()).toEqual(["Guia", "Jejum21"]);
    expect(applyFilters(offers, { idadeMax: 7 }, points).map((o) => o.oferta)).toEqual(["Receitas"]);
    expect(applyFilters(offers, { streakMin: 2 }, points).map((o) => o.oferta)).toEqual(["Guia"]);
    expect(applyFilters(offers, { q: "ansiedade" }, points).map((o) => o.oferta)).toEqual(["Guia"]);
  });

  it("ordenação por qualquer coluna, inclusive leituras seguidas", () => {
    expect(sortOffers(offers, "anuncios_ativos", points).map((o) => o.oferta)[0]).toBe("Guia");
    expect(sortOffers(offers, "streak", points)[0].oferta).toBe("Guia");
    expect(sortOffers(offers, "idade_dias", points, true).at(-1)?.oferta).toBe("Jejum21");
  });

  it("visão por nicho: total de anúncios por leitura e tendência", () => {
    const { dates, niches } = nicheTrends(SNAPS, offers);
    expect(dates).toHaveLength(3);
    const emag = niches.find((n) => n.nicho === "emagrecimento")!;
    expect(emag.totals).toEqual([50, 45, 55]);
    expect(emag).toMatchObject({ offers: 2, last: 55, delta: 10, rising: 0 });
    expect(niches[0].nicho).toBe("ansiedade"); // maior ganho primeiro (+20)
    expect(niches.find((n) => n.nicho === "finanças")?.delta).toBe(-8);
  });

  it("as 3 da semana: só leitura forte, com 7 dias ou mais, uma por nicho", () => {
    const picks = weeklyPicks(offers, points);
    expect(picks.map((p) => p.offer.oferta)).toEqual(["Guia"]);
    expect(picks[0].why.verdict).toBe("Vale olhar agora");
    expect(picks[0].streak).toBe(2);
  });

  it("alertas da Minha lista: o que mudou na última mineração", () => {
    const w = (k: string, status: "acompanhando" | "descartada" = "acompanhando") => ({ offer_key: key(k), status, nota: "", created_at: "", updated_at: "" });
    const ch = watchChanges(offers, [w("Jejum21"), w("Guia"), w("Planilha"), w("Receitas", "descartada")]);
    expect(ch.map((c) => c.kind)).toEqual(["subiu", "sumiu", "caiu"]);
    expect(ch[0].text).toBe("Guia ganhou 20 anúncios (+100%)");
    expect(watchSummary(ch)).toBe("Da sua lista: 1 subiu, 1 caiu, 1 sumiu.");
    expect(watchSummary([])).toBeNull();
  });

  it("CSV com o link do anúncio e o site de destino (opcionais) e o antigo continua valendo", () => {
    const head = RADAR_HEADER_FULL.join(",");
    const ok = parseRadarCsv(`${head}\n2026-11-09,Guia,A,1,ansiedade,40,,,30,24.90,${LINK},https://www.facebook.com/ads/library/?id=99,https://guia.exemplo.com`, new Date("2026-11-10"));
    expect(ok.errors).toEqual([]);
    expect(ok.rows[0]).toMatchObject({ link_anuncio: "https://www.facebook.com/ads/library/?id=99", url_destino: "https://guia.exemplo.com" });
    const bad = parseRadarCsv(`${head}\n2026-11-09,Guia,A,1,ansiedade,40,,,30,24.90,${LINK},https://evil.com/x,javascript:x`, new Date("2026-11-10"));
    expect(bad.errors[0].message).toContain("link_anuncio");
    expect(bad.errors[0].message).toContain("url_destino");
    const empty = parseRadarCsv(`${head}\n2026-11-09,Guia,A,1,ansiedade,40,,,30,24.90,${LINK},,`, new Date("2026-11-10"));
    expect(empty.rows[0]).toMatchObject({ link_anuncio: null, url_destino: null });
    expect(computeRadarOffers([{ ...ok.rows[0], offer_key: "1:guia" }])[0].url_destino).toBe("https://guia.exemplo.com");
  });
});

describe("sino do radar", () => {
  it("acende com mineração mais nova que a última vista", async () => {
    const { hasNewReading } = await import("./radarSeen");
    expect(hasNewReading("2026-11-09", null)).toBe(true);
    expect(hasNewReading("2026-11-09", "2026-11-05")).toBe(true);
    expect(hasNewReading("2026-11-09", "2026-11-09")).toBe(false);
    expect(hasNewReading(null, null)).toBe(false);
  });
});

describe("leitura de decisão e nichos de interesse", async () => {
  const { decisionRead, interestNicheAlerts } = await import("./radarInsights");
  const base = offers.find((o) => o.oferta === "Guia")!;
  it("cada sinal vira uma recomendação em linguagem de decisão", () => {
    expect(decisionRead({ ...base, sumiu: true }).id).toBe("fora");
    expect(decisionRead({ ...base, idade_dias: 3 }).id).toBe("cedo");
    expect(decisionRead({ ...base, variacao_pct: -40, variacao: -10 }).id).toBe("esfriando");
    expect(decisionRead({ ...base, anuncios_ativos: 20 }, [10, 50, 20]).id).toBe("pico_passado");
    const onda = decisionRead({ ...base, idade_dias: 10, anuncios_ativos: 40 }, [20, 40]);
    expect(onda).toMatchObject({ id: "onda", tone: "go" });
    expect(onda.text).toBe("Entrou há 10 dias e já tem 40 anúncios: quem chega agora ainda pega a onda.");
    expect(decisionRead({ ...base, idade_dias: 40 }, [5, 10, 20, 40]).id).toBe("consistente");
    expect(decisionRead({ ...base, idade_dias: 40, variacao_pct: 5, variantes_14d: 30, anuncios_ativos: 40 }, [40, 40]).id).toBe("testando");
    expect(decisionRead({ ...base, idade_dias: 90, variacao_pct: 2, variantes_14d: 2, anuncios_ativos: 40 }, [39, 40]).id).toBe("provado");
    expect(decisionRead({ ...base, idade_dias: 40, variacao_pct: 2, variantes_14d: 0, anuncios_ativos: 12 }, [12, 12]).id).toBe("acompanhar");
  });
  it("as 3 da semana põem os nichos de interesse na frente", () => {
    const two = [...offers, { ...base, offer_key: "x:outra", oferta: "Outra", nicho: "finanças", variacao_pct: 300 }];
    const pts = new Map(points); pts.set("x:outra", [10, 20, 40]);
    expect(weeklyPicks(two, pts, 3, []).map((p) => p.offer.oferta)).toEqual(["Outra", "Guia"]);
    expect(weeklyPicks(two, pts, 3, ["Ansiedade"]).map((p) => p.offer.oferta)).toEqual(["Guia", "Outra"]);
  });
  it("alerta dos nichos de interesse", () => {
    const { niches } = nicheTrends(SNAPS, offers);
    expect(interestNicheAlerts(niches, ["ansiedade", "finanças"])).toEqual(["ansiedade: +20 anúncios na leitura, puxado por Guia", "finanças: -8 anúncios na leitura"]);
  });
});

// Histórico real (mega relatório de 16/11/2026): o CSV que semeia a demonstração precisa entrar inteiro
import { readFileSync } from "node:fs";
import { decisionRead } from "./radarInsights";
describe("histórico real de 16/11", () => {
  const text = readFileSync(new URL("../../docs/exemplos/radar-historico-2026-11-16.csv", import.meta.url), "utf8");
  const { rows, errors } = parseRadarCsv(text, new Date("2026-11-16T23:59:59"));
  const snaps = rows.map((r) => ({ ...r, offer_key: offerKey(r.page_id, r.oferta) }));
  const offers = computeRadarOffers(snaps);
  const { points } = pointsByKey(snaps);
  it("lê sem erro, com 5 leituras", () => {
    expect(errors).toEqual([]);
    expect(new Set(rows.map((r) => r.data)).size).toBe(5);
  });
  it("as mortas aparecem como fora do ar e a marcenaria lidera a alta", () => {
    const read = (nome: string) => decisionRead(offers.find((o) => o.oferta === nome)!, points.get(offers.find((o) => o.oferta === nome)!.offer_key)).id;
    expect(read("40 parábolas explicadas")).toBe("fora");
    expect(read("Criação de galinhas caipiras")).toBe("fora");
    const top = [...offers].filter((o) => !o.sumiu).sort((a, b) => (b.variacao ?? 0) - (a.variacao ?? 0))[0];
    expect(top.oferta).toBe("Marcenaria +2.000 projetos");
  });
});
