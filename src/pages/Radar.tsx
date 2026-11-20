import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { BellRing, Info, Lock, Download, Search, SlidersHorizontal, X, TrendingUp, Sparkles, Clock, FlaskConical, TrendingDown, EyeOff, List, type LucideIcon } from "lucide-react";
import { useApp } from "../state/appContext";
import {
  fmtDay, isoDate, METRIC_LABEL, nextMiningDate, periodChange, radarSeries, radarSummary,
  type RadarMetric, type RadarOffer, type RadarStatus,
} from "../lib/radar";
import { applyFilters, nicheTrends, PANELS, panelOffers, SORT_LABEL, sortOffers, watchChanges, watchSummary, type PanelId, type RadarFilters, type SortKey } from "../lib/radarInsights";
import { createOfferFromRadar, radarOfferHref, useRadarData } from "../state/useRadarData";
import { NichePicker } from "../components/radar/NichePicker";
import { WatchList } from "../components/radar/WatchList";
import { NicheView } from "../components/radar/NicheView";
import { CompareView } from "../components/radar/CompareView";
import { cn, errorMessage, formatMoney } from "../lib/utils";
import { Button, Card, EmptyState, Field, Input, PageHeader, Select, Spinner, Tabs } from "../components/ui";
import { RadarBoard } from "../components/RadarBoard";
import { RadarChart } from "../components/RadarChart";
import { downloadText, radarCsv } from "../lib/exportKit";
import { markRadarSeen } from "../lib/radarSeen";

// Vista 3D em pedaço próprio: só baixa Three.js quem pedir a vista 3D
const RadarRibbons = lazy(() => import("../three/RadarRibbons"));
const hasWebGL = () => {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
};
const readView = (): "2d" | "3d" => { try { return localStorage.getItem("lanca-radar-view") === "3d" ? "3d" : "2d"; } catch { return "2d"; } };

// Radar de ofertas (seção 6). Quem tem plano com radar vê tudo; os outros veem o radar desfocado
// com a data da última atualização. Os dados são públicos (anunciante, contagem e link da Biblioteca):
// o app nunca hospeda criativos de terceiros, só aponta o link.

const MAX_3D = 12; // a vista 3D fica legível até umas 12 fitas; o 2D mostra todas
const PERIODS = [
  { value: "30", label: "30 dias" },
  { value: "60", label: "60 dias" },
  { value: "90", label: "90 dias" },
  { value: "all", label: "Tudo" },
];


const signed = (n: number | null | undefined) => (n == null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("pt-BR")}`);


const short = (d: string) => fmtDay(d, { weekday: "short", day: "2-digit", month: "2-digit" });

function Cell({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="min-w-0 py-3">
      <dt className="font-mono text-xs text-muted">{k}</dt>
      <dd className="mt-1 truncate font-mono text-sm tabular">{children}</dd>
    </div>
  );
}

// Linha de leitura do instrumento: o que a última mineração disse, em mono (no lugar dos cartões de métrica)
function Readout({ count, runs, last, summary }: { count: number; runs: number; last: string | null; summary: ReturnType<typeof radarSummary> }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 border-y border-line sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
      <Cell k="Ofertas">{count}</Cell>
      <Cell k="Minerações">{runs}</Cell>
      {runs > 1 ? (
        <>
          <Cell k="Maior alta">{summary.top ? <span className="text-primary-ink">{summary.top.oferta} {signed(summary.top.variacao)}</span> : "nenhuma subiu"}</Cell>
          <Cell k="Entraram">{summary.entered}</Cell>
          <Cell k="Caíram >50%">{summary.fell}{summary.gone ? ` · ${summary.gone} ${summary.gone === 1 ? "sumiu" : "sumiram"}` : ""}</Cell>
        </>
      ) : (
        <Cell k="Variação">na 2ª mineração</Cell>
      )}
      {last && <Cell k="Próxima leitura"><span className="inline-block first-letter:uppercase">{short(nextMiningDate(last))}</span></Cell>}
    </dl>
  );
}

// Atalho de filtro em cápsula: preto quando ligado, cinza quando desligado
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={cn("press flex h-9 items-center gap-1.5 rounded-full px-4 text-sm whitespace-nowrap", on ? "bg-fg text-bg" : "bg-fill text-fg hover:brightness-95")}>
      {children}{on && <X className="size-3.5 opacity-70" />}
    </button>
  );
}

function UpdatedStamp({ status }: { status: RadarStatus | null }) {
  return (
    <div className="sm:text-right">
      <p className="font-mono text-xs text-muted">Atualizado</p>
      <p className="font-mono text-sm tabular first-letter:uppercase">{status?.last_date ? fmtDay(status.last_date, { weekday: "short", day: "2-digit", month: "short" }) : "ainda não"}</p>
    </div>
  );
}

// Plano sem radar: o desenho fica desfocado (com dados de mentira, nunca os reais) e o convite aparece por cima
function LockedRadar({ status }: { status: RadarStatus | null }) {
  const { plans } = useApp();
  const navigate = useNavigate();
  const top = plans.filter((p) => p.active && p.radar).sort((a, b) => a.price_cents - b.price_cents)[0];
  const fake = [12, 18, 15, 26, 31, 29, 44, 52];
  return (
    <div className="relative overflow-hidden rounded-[var(--radius-panel)] border border-line">
      <div aria-hidden="true" className="pointer-events-none p-6 blur-[6px] select-none">
        <svg viewBox="0 0 700 260" className="h-64 w-full">
          {[0, 1, 2, 3].map((i) => <line key={i} x1="0" x2="700" y1={20 + i * 70} y2={20 + i * 70} stroke="var(--line)" />)}
          {[fake, fake.map((v) => v * 0.6), fake.map((_, i) => 40 - i * 3)].map((ln, k) => (
            <polyline key={k} fill="none" stroke={k === 0 ? "var(--primary)" : "var(--muted)"} strokeWidth="2.5" points={ln.map((v, i) => `${i * 100},${240 - v * 4}`).join(" ")} />
          ))}
        </svg>
        <div className="mt-4 space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-8 rounded-[var(--radius-control)] bg-surface-2" />)}</div>
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-bg/40 p-4">
        <Card className="pop-in max-w-md p-6 shadow-[var(--shadow-float)]">
          <Lock className="size-5" />
          <p className="mt-3 font-display text-2xl font-bold">O radar inteiro é do plano {top?.name ?? "com radar"}</p>
          <p className="mt-2 text-sm text-muted">
            Ofertas low ticket que estão escalando no Meta Ads, com quanto subiram desde a última mineração.
            {status?.offers ? ` A última leitura tem ${status.offers} ofertas.` : ""} Atualizado duas vezes por semana.
          </p>
          <p className="mt-3 font-mono text-xs text-muted first-letter:uppercase">Última atualização: {fmtDay(status?.last_date ?? null)}</p>
          {top && (
            <Button className="mt-5 w-full" onClick={() => navigate("/configuracoes?aba=plano")}>
              Ver o plano {top.name} · {formatMoney(top.price_cents)}/mês
            </Button>
          )}
        </Card>
      </div>
    </div>
  );
}

type Tab = "ofertas" | "lista" | "nichos" | "comparar";
const TABS: Tab[] = ["ofertas", "lista", "nichos", "comparar"];
const STREAKS = [{ value: "", label: "Qualquer sequência" }, { value: "2", label: "Subindo há 2+ leituras" }, { value: "3", label: "Subindo há 3+ leituras" }, { value: "4", label: "Subindo há 4+ leituras" }];
const AGES = [{ value: "", label: "Qualquer idade" }, { value: "0-7", label: "Até 7 dias no ar" }, { value: "7-30", label: "7 a 30 dias" }, { value: "30-", label: "Mais de 30 dias" }];
const PANEL_ICON: Record<PanelId, LucideIcon> = {
  subindo: TrendingUp, novas: Sparkles, tempo: Clock, testadas: FlaskConical, esfriando: TrendingDown, sumiram: EyeOff, todas: List,
};
const num = (v: string) => (v.trim() === "" || Number.isNaN(Number(v.replace(",", "."))) ? null : Number(v.replace(",", ".")));

export default function Radar() {
  const { access, status, snaps: snapsOrNull, offers, points, watch, watched, saveWatch, toggleWatch } = useRadarData();
  const snaps = useMemo(() => snapsOrNull ?? [], [snapsOrNull]);
  // A aba e o painel ficam no endereço (?ver=lista, ?painel=novas): o menu e o Início abrem direto no lugar certo
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.includes(params.get("ver") as Tab) ? (params.get("ver") as Tab) : "ofertas";
  const panel: PanelId = PANELS.some((pn) => pn.id === params.get("painel")) ? (params.get("painel") as PanelId) : "subindo";
  const setTab = (t: Tab) => setParams((cur) => { const n = new URLSearchParams(cur); if (t === "ofertas") n.delete("ver"); else n.set("ver", t); return n; }, { replace: true });
  const setPanel = (pn: PanelId) => setParams((cur) => { const n = new URLSearchParams(cur); n.delete("ver"); if (pn === "subindo") n.delete("painel"); else n.set("painel", pn); return n; }, { replace: true });
  const [nicho, setNicho] = useState("");
  const [period, setPeriod] = useState("60");
  const [metric, setMetric] = useState<RadarMetric>("anuncios_ativos");
  const [q, setQ] = useState("");
  const [precoMin, setPrecoMin] = useState("");
  const [precoMax, setPrecoMax] = useState("");
  const [minAds, setMinAds] = useState("");
  const [age, setAge] = useState("");
  const [streak, setStreak] = useState("");
  const [sort, setSort] = useState<SortKey | "">("");
  const [compare, setCompare] = useState<string[]>([]);
  const [moreFilters, setMoreFilters] = useState(false);
  const { profile } = useApp();
  const mine = useMemo(() => profile?.nichos_interesse ?? [], [profile?.nichos_interesse]);
  const [onlyMine, setOnlyMine] = useState(false);
  const [editingNiches, setEditingNiches] = useState(false);
  const [pickerDismissed, setPickerDismissed] = useState(() => { try { return localStorage.getItem("lanca-nichos-depois") === "1"; } catch { return false; } });
  const [picked, setPicked] = useState<string[] | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [view, setView] = useState<"2d" | "3d">(readView);
  const webgl = useMemo(hasWebGL, []);
  useEffect(() => { try { localStorage.setItem("lanca-radar-view", view); } catch { /* sem armazenamento */ } }, [view]);
  const [basing, setBasing] = useState<string | null>(null);
  const navigate = useNavigate();
  // O sino do topo avisa de mineração nova até a pessoa abrir o radar
  useEffect(() => { if (status?.last_date) markRadarSeen(status.last_date); }, [status?.last_date]);

  // "Começar esta oferta": cria uma oferta do cliente ligada a esta linha do radar (com o retrato da linha de hoje)
  async function startFromRadar(o: RadarOffer) {
    setBasing(o.offer_key);
    try {
      const id = await createOfferFromRadar(o);
      if (watched.has(o.offer_key)) await saveWatch(o.offer_key, { status: "testando" });
      navigate(`/ofertas/${id}`);
    } catch (e) {
      toast.error(errorMessage(e));
      setBasing(null);
    }
  }

  const from = useMemo(() => {
    if (period === "all" || !status?.last_date) return undefined;
    const d = new Date(`${status.last_date}T12:00:00`);
    d.setDate(d.getDate() - Number(period));
    return isoDate(d);
  }, [period, status?.last_date]);

  const nichos = useMemo(() => [...new Set((offers ?? []).map((o) => o.nicho).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")), [offers]);
  const change = useMemo(() => periodChange(snaps, from), [snaps, from]);
  const [ageMin, ageMax] = age ? age.split("-").map((x) => (x === "" ? null : Number(x))) : [null, null];
  const filters: RadarFilters = { q, nicho, precoMin: num(precoMin), precoMax: num(precoMax), minAnuncios: num(minAds), idadeMin: ageMin, idadeMax: ageMax, streakMin: streak ? Number(streak) : null };
  const mineSet = new Set(mine.map((m) => m.toLowerCase()));
  const filtered = applyFilters((offers ?? []).filter((o) => (!from || o.ultima_data >= from) && (!onlyMine || mineSet.has(o.nicho.trim().toLowerCase()))), filters, points);
  const counts = Object.fromEntries(PANELS.map((pn) => [pn.id, panelOffers(filtered, pn.id).length])) as Record<PanelId, number>;
  const visible = sortOffers(panelOffers(filtered, panel), sort || null, points);
  const changes = useMemo(() => watchChanges(offers ?? [], watch), [offers, watch]);
  const trends = useMemo(() => nicheTrends(snaps, offers ?? []), [snaps, offers]);
  const activeFilters = [precoMin, precoMax, minAds, age, streak, nicho, q].filter(Boolean).length;

  // No gráfico: uma linha para cada oferta do painel (pedido de 17/11/2026) ou só as que a pessoa deixou marcadas
  const chartKeys = (picked ?? visible.map((o) => o.offer_key)).filter((k) => visible.some((o) => o.offer_key === k));
  const series = radarSeries(snaps, metric, chartKeys, from);
  const series3d = radarSeries(snaps, metric, chartKeys.slice(0, MAX_3D), from);
  const summary = radarSummary(filtered);
  const runs = new Set(snaps.map((s) => s.data)).size;
  const hasChart = series.dates.length > 1;
  const boardSeries = radarSeries(snaps, "anuncios_ativos", visible.map((o) => o.offer_key), from);
  const highlight = focus ?? summary.top?.offer_key ?? null;

  function toggle(key: string) {
    const cur = picked ?? chartKeys;
    setPicked(cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]);
  }
  function toggleCompare(o: RadarOffer) {
    setCompare((c) => (c.includes(o.offer_key) ? c.filter((k) => k !== o.offer_key) : c.length >= 4 ? (toast.info("Compare até 4 ofertas por vez."), c) : [...c, o.offer_key]));
  }
  function clearFilters() {
    setPrecoMin(""); setPrecoMax(""); setMinAds(""); setAge(""); setStreak(""); setNicho(""); setQ("");
  }

  return (
    <div>
      <PageHeader
        eyebrow="Radar de ofertas"
        title="O que está escalando"
        subtitle="Ofertas low ticket com anúncios ativos na Biblioteca de Anúncios do Meta, leitura a leitura, com o porquê de cada uma."
        actions={<UpdatedStamp status={status} />}
      />

      {!access ? (
        <LockedRadar status={status} />
      ) : offers === null ? (
        <div className="flex min-h-60 items-center justify-center"><Spinner /></div>
      ) : offers.length === 0 ? (
        <EmptyState icon={<Info className="size-5" />} title="Nenhuma mineração ainda" text="O radar aparece aqui depois que o admin sobe o primeiro CSV em Administração > Mineração." />
      ) : (
        <div className="space-y-8">
          {/* As abas logo abaixo do título: o menu (Ofertas, Minha lista, Nichos) abre direto no conteúdo de cada uma */}
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            items={[
              { value: "ofertas", label: "Ofertas" },
              { value: "lista", label: `Minha lista${watch.length ? ` · ${watch.length}` : ""}` },
              { value: "nichos", label: "Nichos" },
              { value: "comparar", label: `Comparar${compare.length ? ` · ${compare.length}` : ""}` },
            ]}
          />

          {tab === "ofertas" && (
            <>
              <Readout count={filtered.length} runs={runs} last={status?.last_date ?? null} summary={summary} />

              {/* O que mudou na sua lista desde a leitura anterior */}
              {watchSummary(changes) && (
                <button onClick={() => setTab("lista")} className="flex w-full flex-wrap items-center gap-3 rounded-[14px] bg-primary/8 px-4 py-3 text-left text-sm hover:bg-primary/12">
                  <BellRing className="size-4 text-primary-ink" />
                  <span className="flex-1"><span className="font-medium">{watchSummary(changes)}</span> <span className="text-muted">{changes.filter((c) => c.kind !== "estavel").slice(0, 2).map((c) => c.text).join(" · ")}</span></span>
                  <span className="text-primary-ink">Ver a lista</span>
                </button>
              )}

              {/* Nichos de interesse: o seletor aparece na primeira visita; depois, a linha com "editar" */}
              {((!mine.length && !pickerDismissed) || editingNiches) && nichos.length > 0 && (
                <NichePicker available={nichos} onDone={() => { setEditingNiches(false); setPickerDismissed(true); try { localStorage.setItem("lanca-nichos-depois", "1"); } catch { /* sem armazenamento */ } }} />
              )}
            </>
          )}

          {tab === "lista" && <WatchList watch={watch} offers={offers} points={points} onSave={saveWatch} onRemove={toggleWatch} />}
          {tab === "nichos" && <NicheView niches={trends.niches} mine={mine} onPick={(n) => { setNicho(n === "Sem nicho" ? "" : n); setPanel("todas"); }} />}
          {tab === "comparar" && <CompareView keys={compare} offers={offers} snaps={snaps} points={points} onRemove={(k) => setCompare((c) => c.filter((x) => x !== k))} />}

          {tab === "ofertas" && (
            <div className="space-y-5">
              {/* Painéis prontos: blocos grandes com a contagem, o coração do radar */}
              {/* No celular, uma fileira que rola para o lado; na tela larga, os 7 lado a lado */}
              <div className="scroll-thin -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0">
              <div className="flex gap-2 sm:grid sm:grid-cols-4 xl:grid-cols-7" role="tablist" aria-label="Painéis do radar">
                {PANELS.map((pn) => {
                  const Icon = PANEL_ICON[pn.id];
                  const on = panel === pn.id;
                  return (
                    <button key={pn.id} role="tab" aria-selected={on} title={pn.hint} onClick={() => { setPanel(pn.id); setPicked(null); }}
                      className={cn("press flex w-[148px] shrink-0 flex-col items-start rounded-[16px] p-3.5 text-left transition-colors duration-200 sm:w-auto sm:min-w-0",
                        on ? "bg-primary text-on-primary shadow-[var(--shadow-float)]" : "bg-surface shadow-[var(--shadow-hairline)] hover:bg-surface-2")}>
                      <Icon className={cn("size-5", on ? "text-on-primary" : "text-primary-ink")} />
                      <span className="mt-3 font-mono text-[28px] leading-none font-semibold tabular">{counts[pn.id]}</span>
                      <span className={cn("mt-1.5 w-full truncate text-sm", on ? "text-on-primary" : "text-fg")}>{pn.label}</span>
                    </button>
                  );
                })}
              </div>
              </div>

              {/* Filtros: busca em destaque, atalhos de um toque e o resto em "Mais filtros" */}
              <Card className="space-y-4 p-4 md:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 flex-1 basis-64">
                    <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted" />
                    <Input aria-label="Buscar oferta" placeholder="Buscar oferta, anunciante ou nicho" value={q} onChange={(e) => setQ(e.target.value)} className="h-12 rounded-full pl-11 text-base" />
                  </div>
                  <Select aria-label="Ordenar" value={sort} onChange={(e) => setSort(e.target.value as SortKey | "")} className="h-12 min-w-0 flex-1 rounded-full sm:w-auto sm:flex-none">
                    <option value="">Ordem do painel</option>
                    {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => <option key={k} value={k}>Ordenar: {SORT_LABEL[k]}</option>)}
                  </Select>
                  <button type="button" onClick={() => setMoreFilters((v) => !v)} aria-expanded={moreFilters}
                    className={cn("press flex h-12 items-center gap-2 rounded-full px-5 text-sm font-medium", moreFilters || activeFilters - (q ? 1 : 0) > 0 ? "bg-fg text-bg" : "bg-fill text-fg hover:brightness-95")}>
                    <SlidersHorizontal className="size-4" /> Filtros{activeFilters - (q ? 1 : 0) > 0 ? ` · ${activeFilters - (q ? 1 : 0)}` : ""}
                  </button>
                </div>

                {/* Atalhos: um toque liga, outro desliga */}
                <div className="scroll-thin -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                  <div className="flex min-w-max gap-1.5">
                    {mine.length > 0 && <Chip on={onlyMine} onClick={() => setOnlyMine((v) => !v)}>Só meus nichos</Chip>}
                    <Chip on={streak === "2"} onClick={() => setStreak(streak === "2" ? "" : "2")}>Subindo há 2+ leituras</Chip>
                    <Chip on={age === "0-7"} onClick={() => setAge(age === "0-7" ? "" : "0-7")}>Até 7 dias no ar</Chip>
                    <Chip on={age === "30-"} onClick={() => setAge(age === "30-" ? "" : "30-")}>Mais de 30 dias</Chip>
                    <Chip on={minAds === "20"} onClick={() => setMinAds(minAds === "20" ? "" : "20")}>20+ anúncios</Chip>
                    <Chip on={precoMax === "20" && !precoMin} onClick={() => { setPrecoMin(""); setPrecoMax(precoMax === "20" ? "" : "20"); }}>Até R$ 20</Chip>
                    {nichos.length > 0 && (
                      <button type="button" onClick={() => setEditingNiches(true)} className="h-9 px-2 text-sm whitespace-nowrap text-primary-ink hover:underline">
                        {mine.length ? `Meus nichos (${mine.length}): editar` : "Escolher meus nichos"}
                      </button>
                    )}
                  </div>
                </div>

                {moreFilters && (
                  <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label="Nicho">
                      <Select value={nicho} onChange={(e) => setNicho(e.target.value)}>
                        <option value="">Todos os nichos</option>
                        {nichos.map((n) => <option key={n} value={n}>{n}</option>)}
                      </Select>
                    </Field>
                    <Field label="Período">
                      <Select value={period} onChange={(e) => setPeriod(e.target.value)}>
                        {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </Select>
                    </Field>
                    <Field label="Sequência de alta">
                      <Select value={streak} onChange={(e) => setStreak(e.target.value)}>
                        {STREAKS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </Select>
                    </Field>
                    <Field label="Idade da oferta">
                      <Select value={age} onChange={(e) => setAge(e.target.value)}>
                        {AGES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                      </Select>
                    </Field>
                    <Field label="Preço (R$)">
                      <div className="flex gap-2">
                        <Input aria-label="Preço mínimo" inputMode="decimal" placeholder="de" value={precoMin} onChange={(e) => setPrecoMin(e.target.value)} />
                        <Input aria-label="Preço máximo" inputMode="decimal" placeholder="até" value={precoMax} onChange={(e) => setPrecoMax(e.target.value)} />
                      </div>
                    </Field>
                    <Field label="Mínimo de anúncios ativos">
                      <Input inputMode="numeric" placeholder="ex.: 20" value={minAds} onChange={(e) => setMinAds(e.target.value)} />
                    </Field>
                  </div>
                )}

                {/* Resultado: quantas ofertas, o que o painel mostra e as ações */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-4">
                  <p className="text-sm">
                    <span className="font-mono text-lg font-semibold tabular">{visible.length}</span>{" "}
                    <span className="text-muted">{visible.length === 1 ? "oferta" : "ofertas"} · {PANELS.find((pn) => pn.id === panel)?.hint}</span>
                  </p>
                  <div className="ml-auto flex flex-wrap items-center gap-1">
                    {activeFilters > 0 && <Button variant="ghost" size="sm" onClick={clearFilters}><X className="size-4" /> Limpar filtros ({activeFilters})</Button>}
                    {picked && <Button variant="ghost" size="sm" onClick={() => setPicked(null)}>Voltar ao gráfico padrão</Button>}
                    {/* Exportar sem prender: a lista filtrada, com a leitura e os motivos, vai para a planilha */}
                    <Button variant="ghost" size="sm" disabled={!visible.length} onClick={() => downloadText(`radar-${status?.last_date ?? "ofertas"}.csv`, radarCsv(visible, boardSeries), "text/csv;charset=utf-8")}>
                      <Download className="size-4" /> Exportar CSV
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Gráfico só com duas minerações ou mais: com uma, seria um ponto solto */}
              {hasChart && chartKeys.length > 0 && (
                <Card className="p-4 md:p-5">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Select aria-label="Eixo vertical" value={metric} onChange={(e) => setMetric(e.target.value as RadarMetric)} className="h-8 w-auto text-sm">
                        {(Object.keys(METRIC_LABEL) as RadarMetric[]).map((m) => <option key={m} value={m}>{METRIC_LABEL[m]}</option>)}
                      </Select>
                      <p className="text-sm font-medium">por mineração</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="hidden font-mono text-xs text-muted sm:block">{view === "3d" && webgl ? series3d.lines.length : chartKeys.length} de {visible.length} ofertas · desmarque pelo número</p>
                      <div className="flex rounded-[var(--radius-control)] border border-line p-0.5" role="group" aria-label="Vista do gráfico">
                        {(["2d", "3d"] as const).map((v) => (
                          <button key={v} onClick={() => setView(v)} aria-pressed={view === v} disabled={v === "3d" && !webgl} title={v === "3d" && !webgl ? "Este aparelho não tem WebGL" : undefined}
                            className={cn("h-7 rounded-full px-2.5 font-mono text-xs disabled:opacity-40", view === v ? "bg-surface-2 text-fg" : "text-muted hover:text-fg")}>{v}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                  {view === "3d" && webgl ? (
                    <Suspense fallback={<div className="flex h-[340px] items-center justify-center"><Spinner /></div>}>
                      <RadarRibbons series={series3d} focus={highlight} onFocus={setFocus} label={`Vista 3D de ${METRIC_LABEL[metric].toLowerCase()} de ${series3d.lines.length} ofertas; os números estão na lista abaixo.`} />
                    </Suspense>
                  ) : (
                    <RadarChart series={series} focus={highlight} onFocus={setFocus} label={`Gráfico de ${METRIC_LABEL[metric].toLowerCase()} de ${chartKeys.length} ofertas; os números estão na lista abaixo.`} />
                  )}
                </Card>
              )}

              <RadarBoard
                offers={visible}
                series={boardSeries}
                period={change}
                chartKeys={chartKeys}
                showChartToggle={hasChart}
                highlight={highlight}
                basing={basing}
                onToggle={toggle}
                onFocus={setFocus}
                onBase={startFromRadar}
                detailHref={(o) => radarOfferHref(o.offer_key)}
                watched={watched}
                onWatch={toggleWatch}
                compared={new Set(compare)}
                onCompare={toggleCompare}
              />
              {visible.length === 0 && <p className="text-sm text-muted">Nenhuma oferta neste painel com esses filtros.</p>}
              {compare.length > 0 && (
                <button onClick={() => setTab("comparar")} className="glass-bar sticky bottom-4 z-10 mx-auto flex items-center gap-2 rounded-full px-5 py-2.5 text-sm shadow-[var(--shadow-float)]">
                  Comparar {compare.length} {compare.length === 1 ? "oferta" : "ofertas"} <span className="text-primary-ink">Abrir</span>
                </button>
              )}
              <p className="font-mono text-xs text-muted">A contagem é um mínimo (só o que carregou na Biblioteca de Anúncios). É sinal de escala, não prova de venda.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
