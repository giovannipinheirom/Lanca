// Radar completo (pedido de 16/11/2026): gestão e visão das ofertas que estão dando certo.
// Tudo calculado em código a partir das leituras da mineração (nada inventado), testado em radarInsights.test.ts.
import { radarWhy, risingStreak, type RadarOffer, type RadarSnapshot, type RadarWatch, type RadarWhy } from "./radar";

/** Anúncios ativos de cada oferta em todas as leituras (null onde ela não apareceu). */
export function pointsByKey(snaps: RadarSnapshot[]): { dates: string[]; points: Map<string, (number | null)[]> } {
  const dates = [...new Set(snaps.map((s) => s.data))].sort();
  const idx = new Map(dates.map((d, i) => [d, i]));
  const points = new Map<string, (number | null)[]>();
  for (const s of snaps) {
    const arr = points.get(s.offer_key) ?? dates.map(() => null);
    arr[idx.get(s.data)!] = s.anuncios_ativos;
    points.set(s.offer_key, arr);
  }
  return { dates, points };
}

// ---------- Histórico de uma oferta ----------

export interface HistoryRow {
  data: string;
  present: boolean; // apareceu nesta leitura
  anuncios_ativos: number | null;
  familias_vivas: number | null;
  variantes_14d: number | null;
  idade_dias: number | null;
  preco: number | null;
  delta: number | null; // anúncios ativos vs. a leitura anterior em que apareceu
  pct: number | null;
}

export interface OfferHistory {
  rows: HistoryRow[]; // uma por leitura da mineração, da mais antiga à mais recente
  readings: number; // em quantas leituras apareceu
  first: string | null;
  last: string | null;
  peak: { value: number; data: string } | null;
  totalDelta: number | null; // da primeira à última aparição
  totalPct: number | null;
  streak: number; // leituras seguidas subindo, contando da última
  priceChanges: number; // quantas vezes o preço mudou
}

const pct = (from: number, to: number) => (from > 0 ? Math.round((1000 * (to - from)) / from) / 10 : null);

export function offerHistory(snaps: RadarSnapshot[], key: string): OfferHistory {
  const dates = [...new Set(snaps.map((s) => s.data))].sort();
  const own = new Map(snaps.filter((s) => s.offer_key === key).map((s) => [s.data, s]));
  let prev: number | null = null;
  let prevPrice: number | null = null;
  let priceChanges = 0;
  let peak: OfferHistory["peak"] = null;
  const rows: HistoryRow[] = dates.map((d) => {
    const s = own.get(d);
    if (!s) return { data: d, present: false, anuncios_ativos: null, familias_vivas: null, variantes_14d: null, idade_dias: null, preco: null, delta: null, pct: null };
    const delta = prev == null ? null : s.anuncios_ativos - prev;
    const row: HistoryRow = {
      data: d, present: true, anuncios_ativos: s.anuncios_ativos, familias_vivas: s.familias_vivas, variantes_14d: s.variantes_14d,
      idade_dias: s.idade_dias, preco: s.preco, delta, pct: prev == null ? null : pct(prev, s.anuncios_ativos),
    };
    if (!peak || s.anuncios_ativos > peak.value) peak = { value: s.anuncios_ativos, data: d };
    if (s.preco != null) {
      if (prevPrice != null && s.preco !== prevPrice) priceChanges++;
      prevPrice = s.preco;
    }
    prev = s.anuncios_ativos;
    return row;
  });
  const present = rows.filter((r) => r.present);
  const firstRow = present[0];
  const lastRow = present[present.length - 1];
  return {
    rows,
    readings: present.length,
    first: firstRow?.data ?? null,
    last: lastRow?.data ?? null,
    peak,
    totalDelta: firstRow && lastRow ? lastRow.anuncios_ativos! - firstRow.anuncios_ativos! : null,
    totalPct: firstRow && lastRow ? pct(firstRow.anuncios_ativos!, lastRow.anuncios_ativos!) : null,
    streak: risingStreak(rows.map((r) => r.anuncios_ativos)),
    priceChanges,
  };
}

// ---------- Painéis prontos ----------

export type PanelId = "subindo" | "novas" | "tempo" | "testadas" | "esfriando" | "sumiram" | "todas";

export const PANELS: { id: PanelId; label: string; hint: string }[] = [
  { id: "subindo", label: "Subindo", hint: "Ganharam anúncios desde a leitura anterior, as que mais subiram primeiro." },
  { id: "novas", label: "Entraram agora", hint: "Apareceram pela primeira vez na última mineração." },
  { id: "tempo", label: "Mais tempo no ar", hint: "As mais antigas ainda ativas: quem dura costuma estar pagando a conta (hipótese)." },
  { id: "testadas", label: "Mais testadas", hint: "Mais criativos novos nos últimos 14 dias: o anunciante está investindo em testes (hipótese)." },
  { id: "esfriando", label: "Esfriando", hint: "Perderam anúncios desde a leitura anterior." },
  { id: "sumiram", label: "Sumiram", hint: "Não apareceram na última mineração." },
  { id: "todas", label: "Todas", hint: "Todas as ofertas do radar." },
];

const desc = (a: number | null | undefined, b: number | null | undefined) => (b ?? -Infinity) - (a ?? -Infinity);

export function panelOffers(offers: RadarOffer[], panel: PanelId): RadarOffer[] {
  const live = offers.filter((o) => !o.sumiu);
  switch (panel) {
    case "subindo":
      return live.filter((o) => (o.variacao ?? 0) > 0).sort((a, b) => desc(a.variacao_pct, b.variacao_pct) || desc(a.variacao, b.variacao));
    case "novas":
      return live.filter((o) => o.nova).sort((a, b) => b.anuncios_ativos - a.anuncios_ativos);
    case "tempo":
      return live.filter((o) => o.idade_dias != null).sort((a, b) => desc(a.idade_dias, b.idade_dias) || b.anuncios_ativos - a.anuncios_ativos);
    case "testadas":
      return live.filter((o) => (o.variantes_14d ?? 0) > 0).sort((a, b) => desc(a.variantes_14d, b.variantes_14d));
    case "esfriando":
      return live.filter((o) => (o.variacao ?? 0) < 0).sort((a, b) => (a.variacao_pct ?? 0) - (b.variacao_pct ?? 0));
    case "sumiram":
      return offers.filter((o) => o.sumiu).sort((a, b) => (a.ultima_data < b.ultima_data ? 1 : -1));
    default:
      return [...offers].sort((a, b) => Number(a.sumiu) - Number(b.sumiu) || desc(a.variacao, b.variacao) || b.anuncios_ativos - a.anuncios_ativos);
  }
}

// ---------- Filtros e ordenação ----------

export interface RadarFilters {
  q?: string;
  nicho?: string;
  precoMin?: number | null;
  precoMax?: number | null;
  minAnuncios?: number | null;
  idadeMin?: number | null;
  idadeMax?: number | null;
  streakMin?: number | null; // subiu em pelo menos N leituras seguidas
}

export function applyFilters(offers: RadarOffer[], f: RadarFilters, points: Map<string, (number | null)[]>): RadarOffer[] {
  const q = f.q?.trim().toLowerCase();
  return offers.filter((o) => {
    if (q && !`${o.oferta} ${o.anunciante} ${o.nicho}`.toLowerCase().includes(q)) return false;
    if (f.nicho && o.nicho !== f.nicho) return false;
    if (f.precoMin != null && (o.preco == null || o.preco < f.precoMin)) return false;
    if (f.precoMax != null && (o.preco == null || o.preco > f.precoMax)) return false;
    if (f.minAnuncios != null && o.anuncios_ativos < f.minAnuncios) return false;
    if (f.idadeMin != null && (o.idade_dias == null || o.idade_dias < f.idadeMin)) return false;
    if (f.idadeMax != null && (o.idade_dias == null || o.idade_dias > f.idadeMax)) return false;
    if (f.streakMin && risingStreak(points.get(o.offer_key) ?? []) < f.streakMin) return false;
    return true;
  });
}

export type SortKey = "variacao" | "variacao_pct" | "anuncios_ativos" | "idade_dias" | "variantes_14d" | "preco" | "streak";
export const SORT_LABEL: Record<SortKey, string> = {
  variacao: "Mais anúncios ganhos", variacao_pct: "Maior alta (%)", anuncios_ativos: "Mais anúncios ativos", idade_dias: "Mais tempo no ar",
  variantes_14d: "Mais criativos novos", preco: "Maior preço", streak: "Mais leituras subindo",
};

export function sortOffers(offers: RadarOffer[], key: SortKey | null, points: Map<string, (number | null)[]>, asc = false): RadarOffer[] {
  if (!key) return offers;
  const val = (o: RadarOffer) => (key === "streak" ? risingStreak(points.get(o.offer_key) ?? []) : (o[key] as number | null));
  const out = [...offers].sort((a, b) => desc(val(a), val(b)) || b.anuncios_ativos - a.anuncios_ativos);
  return asc ? out.reverse() : out;
}

// ---------- Visão por nicho ----------

export interface NicheTrend {
  nicho: string;
  offers: number; // ofertas ativas na última leitura
  totals: (number | null)[]; // soma de anúncios ativos por leitura
  last: number;
  delta: number | null; // vs. leitura anterior
  pct: number | null;
  rising: number; // quantas ofertas do nicho subiram
  top: { offer_key: string; oferta: string; variacao: number | null } | null;
}

export function nicheTrends(snaps: RadarSnapshot[], offers: RadarOffer[]): { dates: string[]; niches: NicheTrend[] } {
  const dates = [...new Set(snaps.map((s) => s.data))].sort();
  const name = (n: string) => n.trim() || "Sem nicho";
  const byNiche = new Map<string, number[]>();
  for (const s of snaps) {
    const arr = byNiche.get(name(s.nicho)) ?? dates.map(() => 0);
    arr[dates.indexOf(s.data)] += s.anuncios_ativos;
    byNiche.set(name(s.nicho), arr);
  }
  const niches: NicheTrend[] = [...byNiche.entries()].map(([nicho, totals]) => {
    const live = offers.filter((o) => !o.sumiu && name(o.nicho) === nicho);
    const last = totals[totals.length - 1] ?? 0;
    const prev = totals.length > 1 ? totals[totals.length - 2] : null;
    const top = [...live].sort((a, b) => desc(a.variacao, b.variacao))[0];
    return {
      nicho, offers: live.length, totals, last,
      delta: prev == null ? null : last - prev,
      pct: prev == null ? null : pct(prev, last),
      rising: live.filter((o) => (o.variacao ?? 0) > 0).length,
      top: top ? { offer_key: top.offer_key, oferta: top.oferta, variacao: top.variacao } : null,
    };
  });
  return { dates, niches: niches.sort((a, b) => desc(a.delta, b.delta) || b.last - a.last) };
}

// ---------- As 3 da semana ----------

export interface WeeklyPick { offer: RadarOffer; why: RadarWhy; streak: number }

/**
 * A curadoria da semana: só ofertas com leitura forte ("Vale olhar agora"), ainda no ar e com pelo menos 7 dias
 * (as muito novas ainda não provaram nada). Ordem: mais leituras seguidas subindo, maior alta, mais anúncios.
 * Uma por nicho, para a lista não virar três do mesmo assunto.
 */
export function weeklyPicks(offers: RadarOffer[], points: Map<string, (number | null)[]>, n = 3, prefer: string[] = []): WeeklyPick[] {
  // Nichos de interesse do cliente (0032) vêm primeiro; o resto completa a lista
  const mine = new Set(prefer.map((x) => x.trim().toLowerCase()).filter(Boolean));
  const isMine = (o: RadarOffer) => mine.has(o.nicho.trim().toLowerCase());
  const ranked = offers
    .filter((o) => !o.sumiu && (o.idade_dias == null || o.idade_dias >= 7))
    .map((o) => ({ offer: o, why: radarWhy(o, points.get(o.offer_key) ?? []), streak: risingStreak(points.get(o.offer_key) ?? []) }))
    .filter((p) => p.why.strong)
    .sort((a, b) => Number(isMine(b.offer)) - Number(isMine(a.offer)) || b.streak - a.streak || desc(a.offer.variacao_pct, b.offer.variacao_pct) || b.offer.anuncios_ativos - a.offer.anuncios_ativos);
  const out: WeeklyPick[] = [];
  const used = new Set<string>();
  for (const p of ranked) {
    const k = p.offer.nicho.trim().toLowerCase() || p.offer.offer_key;
    if (used.has(k)) continue;
    used.add(k);
    out.push(p);
    if (out.length === n) break;
  }
  return out;
}

// ---------- Minha lista: o que mudou na última mineração (alertas) ----------

export interface WatchChange {
  offer_key: string;
  oferta: string;
  kind: "subiu" | "caiu" | "sumiu" | "estavel";
  text: string;
}

export function watchChanges(offers: RadarOffer[], watch: RadarWatch[]): WatchChange[] {
  const byKey = new Map(offers.map((o) => [o.offer_key, o]));
  const out: WatchChange[] = [];
  for (const w of watch) {
    if (w.status === "descartada") continue;
    const o = byKey.get(w.offer_key);
    if (!o) continue;
    if (o.sumiu) out.push({ offer_key: o.offer_key, oferta: o.oferta, kind: "sumiu", text: `${o.oferta} não apareceu na última mineração` });
    else if ((o.variacao ?? 0) > 0) out.push({ offer_key: o.offer_key, oferta: o.oferta, kind: "subiu", text: `${o.oferta} ganhou ${o.variacao} anúncios${o.variacao_pct != null ? ` (+${Math.round(o.variacao_pct)}%)` : ""}` });
    else if ((o.variacao ?? 0) < 0) out.push({ offer_key: o.offer_key, oferta: o.oferta, kind: "caiu", text: `${o.oferta} perdeu ${Math.abs(o.variacao!)} anúncios` });
    else out.push({ offer_key: o.offer_key, oferta: o.oferta, kind: "estavel", text: `${o.oferta} ficou estável` });
  }
  const order = { subiu: 0, sumiu: 1, caiu: 2, estavel: 3 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

/** Resumo de uma frase para o sino: "3 da sua lista subiram, 1 sumiu". */
export function watchSummary(changes: WatchChange[]): string | null {
  const n = (k: WatchChange["kind"]) => changes.filter((c) => c.kind === k).length;
  const parts = [
    n("subiu") && `${n("subiu")} ${n("subiu") === 1 ? "subiu" : "subiram"}`,
    n("caiu") && `${n("caiu")} ${n("caiu") === 1 ? "caiu" : "caíram"}`,
    n("sumiu") && `${n("sumiu")} ${n("sumiu") === 1 ? "sumiu" : "sumiram"}`,
  ].filter(Boolean);
  return parts.length ? `Da sua lista: ${parts.join(", ")}.` : null;
}

// ---------- Leitura de decisão (17/11/2026) ----------
// O porquê no idioma de quem decide: o que o sinal sugere fazer. Regras simples e fixas, em ordem de prioridade;
// é sempre hipótese (o app diz o que os números sugerem, não garante venda).

export interface DecisionRead {
  id: "fora" | "cedo" | "onda" | "consistente" | "testando" | "esfriando" | "pico_passado" | "provado" | "acompanhar";
  title: string;
  text: string;
  tone: "go" | "wait" | "stop";
}

export function decisionRead(o: RadarOffer, points: (number | null)[] = []): DecisionRead {
  const streak = risingStreak(points);
  const peak = Math.max(o.anuncios_ativos, ...points.filter((v): v is number => v != null));
  const age = o.idade_dias;
  const pctNow = o.variacao_pct;
  const share = o.variantes_14d != null && o.anuncios_ativos > 0 ? o.variantes_14d / o.anuncios_ativos : 0;
  if (o.sumiu) return { id: "fora", tone: "stop", title: "Saiu do ar", text: "Não apareceu na última mineração. Não comece por ela; se estiver na sua lista, veja se volta na próxima leitura." };
  if (age != null && age < 7) return { id: "cedo", tone: "wait", title: "Cedo para concluir", text: `Menos de uma semana no ar. Salve na lista e veja o que ela faz na próxima leitura antes de investir.` };
  if (pctNow != null && pctNow <= -20) return { id: "esfriando", tone: "stop", title: "Esfriando", text: `Perdeu ${Math.abs(Math.round(pctNow))}% dos anúncios desde a leitura anterior: pode estar saturando. Só entre com um ângulo bem diferente.` };
  if (peak >= 10 && o.anuncios_ativos < 0.6 * peak) return { id: "pico_passado", tone: "stop", title: "Abaixo do pico", text: `Está ${Math.round(100 - (100 * o.anuncios_ativos) / peak)}% abaixo do pico de ${peak} anúncios: a onda pode ter passado.` };
  if (age != null && age <= 21 && o.anuncios_ativos >= 20 && (streak >= 1 || o.nova)) return { id: "onda", tone: "go", title: "Onda começando", text: `Entrou há ${age} dias e já tem ${o.anuncios_ativos} anúncios: quem chega agora ainda pega a onda.` };
  if (streak >= 3) return { id: "consistente", tone: "go", title: "Escala consistente", text: `Sobe há ${streak} leituras seguidas: é escala, não um pico isolado. Bom candidato para modelar agora.` };
  if (share >= 0.5 && o.anuncios_ativos >= 10) return { id: "testando", tone: "wait", title: "Ainda testando", text: "Mais da metade dos anúncios tem menos de 14 dias: o anunciante ainda procura o ângulo. Acompanhe mais uma leitura ou teste ângulos diferentes dos dele." };
  if (age != null && age >= 60 && o.anuncios_ativos >= 20 && (pctNow == null || Math.abs(pctNow) < 20)) return { id: "provado", tone: "go", title: "Mercado provado", text: `No ar há ${age} dias e estável: o mercado compra, mas a entrada é mais disputada. Diferencie no mecanismo e no ângulo.` };
  if (streak >= 2 || (pctNow != null && pctNow >= 20)) return { id: "consistente", tone: "go", title: "Subindo", text: "Ganhando anúncios nas últimas leituras. Vale abrir o destino e começar a análise." };
  return { id: "acompanhar", tone: "wait", title: "Acompanhar", text: "Sem sinal forte por enquanto. Salve na lista se o nicho interessa e veja a próxima leitura." };
}

// ---------- Nichos de interesse: o que mudou neles (alertas) ----------

export function interestNicheAlerts(niches: NicheTrend[], interest: string[]): string[] {
  const mine = new Set(interest.map((x) => x.trim().toLowerCase()));
  return niches
    .filter((n) => mine.has(n.nicho.toLowerCase()) && n.delta != null && n.delta !== 0)
    .map((n) => `${n.nicho}: ${n.delta! > 0 ? "+" : ""}${n.delta} anúncios na leitura${n.top && (n.top.variacao ?? 0) > 0 ? `, puxado por ${n.top.oferta}` : ""}`);
}
