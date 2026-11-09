import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowUpRight, Info, Lock } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import {
  fmtDay, isoDate, METRIC_LABEL, periodChange, radarSeries, radarSummary,
  type RadarMetric, type RadarOffer, type RadarSnapshot, type RadarStatus,
} from "../lib/radar";
import { cn, errorMessage, formatMoney } from "../lib/utils";
import { Badge, Button, Card, EmptyState, Input, Metric, PageHeader, Select, Spinner } from "../components/ui";
import { RadarChart } from "../components/RadarChart";
import { useRadarAccess } from "../state/useRadarAccess";

// Vista 3D em pedaço próprio: só baixa Three.js quem pedir a vista 3D
const RadarRibbons = lazy(() => import("../three/RadarRibbons"));
const hasWebGL = () => {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
};
const readView = (): "2d" | "3d" => { try { return localStorage.getItem("lanca-radar-view") === "3d" ? "3d" : "2d"; } catch { return "2d"; } };

// Radar de ofertas (seção 6). O cliente do plano de topo vê tudo; os outros veem o radar desfocado
// com a data da última atualização. Os dados são públicos (anunciante, contagem e link da Biblioteca):
// o app nunca hospeda criativos de terceiros, só aponta o link.

const MAX_LINES = 8;
const PERIODS = [
  { value: "30", label: "30 dias" },
  { value: "60", label: "60 dias" },
  { value: "90", label: "90 dias" },
  { value: "all", label: "Tudo" },
];


const signed = (n: number | null | undefined) => (n == null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("pt-BR")}`);
const signedPct = (n: number | null | undefined) => (n == null ? "" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);


function UpdatedStamp({ status }: { status: RadarStatus | null }) {
  return (
    <div className="text-right">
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
          <p className="mt-3 font-display text-2xl font-bold">O radar inteiro é do plano {top?.name ?? "de topo"}</p>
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

export default function Radar() {
  const access = useRadarAccess();
  const [status, setStatus] = useState<RadarStatus | null>(null);
  const [offers, setOffers] = useState<RadarOffer[] | null>(null);
  const [snaps, setSnaps] = useState<RadarSnapshot[]>([]);
  const [nicho, setNicho] = useState("");
  const [period, setPeriod] = useState("60");
  const [metric, setMetric] = useState<RadarMetric>("anuncios_ativos");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[] | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [view, setView] = useState<"2d" | "3d">(readView);
  const webgl = useMemo(hasWebGL, []);
  useEffect(() => { try { localStorage.setItem("lanca-radar-view", view); } catch { /* sem armazenamento */ } }, [view]);
  const [basing, setBasing] = useState<string | null>(null);
  const navigate = useNavigate();

  // "Usar como base": cria uma oferta do cliente ligada a esta linha do radar (com o retrato da linha de hoje)
  async function startFromRadar(o: RadarOffer) {
    setBasing(o.offer_key);
    try {
      const offer = await backend.createOffer({
        nome: o.oferta,
        origem: "radar",
        dna: o.nicho ? { nicho: o.nicho } : {},
        radar_ref: {
          offer_key: o.offer_key, oferta: o.oferta, anunciante: o.anunciante, page_id: o.page_id, nicho: o.nicho,
          link_ad_library: o.link_ad_library, anuncios_ativos: o.anuncios_ativos, ultima_data: o.ultima_data, variacao: o.variacao,
        },
      });
      navigate(`/ofertas/${offer.id}`);
    } catch (e) {
      toast.error(errorMessage(e));
      setBasing(null);
    }
  }

  useEffect(() => {
    backend.radarStatus().then(setStatus).catch(() => setStatus(null));
    if (!access) return;
    Promise.all([backend.listRadarOffers(), backend.listRadarSnapshots()])
      .then(([o, s]) => { setOffers(o); setSnaps(s); })
      .catch(() => setOffers([]));
  }, [access]);

  const from = useMemo(() => {
    if (period === "all" || !status?.last_date) return undefined;
    const d = new Date(`${status.last_date}T12:00:00`);
    d.setDate(d.getDate() - Number(period));
    return isoDate(d);
  }, [period, status?.last_date]);

  const nichos = useMemo(() => [...new Set((offers ?? []).map((o) => o.nicho).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")), [offers]);
  const change = useMemo(() => periodChange(snaps, from), [snaps, from]);

  const visible = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (offers ?? [])
      .filter((o) => (!nicho || o.nicho === nicho) && (!n || `${o.oferta} ${o.anunciante}`.toLowerCase().includes(n)))
      .filter((o) => !from || o.ultima_data >= from)
      .sort((a, b) => Number(a.sumiu) - Number(b.sumiu) || (b.variacao ?? -Infinity) - (a.variacao ?? -Infinity) || b.anuncios_ativos - a.anuncios_ativos);
  }, [offers, nicho, q, from]);

  // No gráfico: o que a pessoa marcou ou, por padrão, as que mais subiram
  const chartKeys = useMemo(() => {
    const keys = picked ?? visible.filter((o) => !o.sumiu).slice(0, 6).map((o) => o.offer_key);
    return keys.filter((k) => visible.some((o) => o.offer_key === k)).slice(0, MAX_LINES);
  }, [picked, visible]);

  const series = useMemo(() => radarSeries(snaps, metric, chartKeys, from), [snaps, metric, chartKeys, from]);
  const summary = useMemo(() => radarSummary(visible), [visible]);
  const highlight = focus ?? summary.top?.offer_key ?? null;

  function toggle(key: string) {
    const cur = picked ?? chartKeys;
    setPicked(cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key].slice(-MAX_LINES));
  }

  return (
    <div>
      <PageHeader
        eyebrow="Radar de ofertas"
        title="O que está escalando"
        subtitle="Ofertas low ticket com anúncios ativos na Biblioteca de Anúncios do Meta, e quanto cada uma subiu desde a mineração anterior."
        actions={<UpdatedStamp status={status} />}
      />

      {!access ? (
        <LockedRadar status={status} />
      ) : offers === null ? (
        <div className="flex min-h-60 items-center justify-center"><Spinner /></div>
      ) : offers.length === 0 ? (
        <EmptyState icon={<Info className="size-5" />} title="Nenhuma mineração ainda" text="O radar aparece aqui depois que o admin sobe o primeiro CSV em Administração > Mineração." />
      ) : (
        <div className="space-y-6">
          <p className="flex items-start gap-2 rounded-[var(--radius-control)] border border-line bg-surface-2 px-3 py-2 text-sm text-muted">
            <Info className="mt-0.5 size-4 shrink-0" />
            A contagem é um mínimo (só o que carregou na Biblioteca de Anúncios). É sinal de escala, não prova de venda.
          </p>

          <Card className="grid grid-cols-1 gap-px overflow-hidden bg-line sm:grid-cols-3">
            <div className="bg-surface p-5">
              <Metric
                label="Maior alta desde a mineração anterior"
                value={summary.top ? <span className="text-primary-ink">{signed(summary.top.variacao)}</span> : "—"}
                detail={summary.top ? `${summary.top.oferta} · ${signedPct(summary.top.variacao_pct) || "nova"}` : "Nenhuma oferta subiu"}
              />
            </div>
            <div className="bg-surface p-5"><Metric label="Entraram no radar" value={summary.entered} detail="apareceram na última mineração" /></div>
            <div className="bg-surface p-5"><Metric label="Caíram mais de 50%" value={summary.fell} detail={`${summary.gone} ${summary.gone === 1 ? "sumiu" : "sumiram"} da última leitura`} /></div>
          </Card>

          <div className="flex flex-wrap items-end gap-2">
            <Select aria-label="Nicho" value={nicho} onChange={(e) => setNicho(e.target.value)} className="w-auto min-w-40">
              <option value="">Todos os nichos</option>
              {nichos.map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
            <Select aria-label="Período" value={period} onChange={(e) => setPeriod(e.target.value)} className="w-auto">
              {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </Select>
            <Select aria-label="Eixo vertical" value={metric} onChange={(e) => setMetric(e.target.value as RadarMetric)} className="w-auto">
              {(Object.keys(METRIC_LABEL) as RadarMetric[]).map((m) => <option key={m} value={m}>{METRIC_LABEL[m]}</option>)}
            </Select>
            <Input aria-label="Buscar oferta" placeholder="Buscar oferta ou anunciante" value={q} onChange={(e) => setQ(e.target.value)} className="w-auto min-w-56 flex-1 sm:flex-none" />
            {picked && <Button variant="ghost" size="sm" onClick={() => setPicked(null)}>Voltar às que mais subiram</Button>}
          </div>

          <Card className="p-4 md:p-5">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <p className="text-sm font-medium">{METRIC_LABEL[metric]} por mineração</p>
              <div className="flex items-center gap-3">
                <p className="hidden font-mono text-xs text-muted sm:block">{chartKeys.length} de {visible.length} ofertas</p>
                <div className="flex rounded-[var(--radius-control)] border border-line p-0.5" role="group" aria-label="Vista do gráfico">
                  {(["2d", "3d"] as const).map((v) => (
                    <button key={v} onClick={() => setView(v)} aria-pressed={view === v} disabled={v === "3d" && !webgl} title={v === "3d" && !webgl ? "Este aparelho não tem WebGL" : undefined}
                      className={cn("h-7 rounded-[3px] px-2.5 font-mono text-xs uppercase disabled:opacity-40", view === v ? "bg-surface-2 text-fg" : "text-muted hover:text-fg")}>{v}</button>
                  ))}
                </div>
              </div>
            </div>
            {series.dates.length && view === "3d" && webgl ? (
              <Suspense fallback={<div className="flex h-[340px] items-center justify-center"><Spinner /></div>}>
                <RadarRibbons series={series} focus={highlight} onFocus={setFocus} label={`Vista 3D de ${METRIC_LABEL[metric].toLowerCase()} de ${chartKeys.length} ofertas; os números estão na tabela abaixo.`} />
              </Suspense>
            ) : series.dates.length ? (
              <RadarChart
                series={series}
                focus={highlight}
                onFocus={setFocus}
                label={`Gráfico de ${METRIC_LABEL[metric].toLowerCase()} de ${chartKeys.length} ofertas; os números estão na tabela abaixo.`}
              />
            ) : (
              <p className="py-16 text-center text-sm text-muted">Sem leituras nesse período.</p>
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto scroll-thin">
              <table className="w-full min-w-[1000px] text-sm">
                <caption className="sr-only">Ofertas do radar, da que mais subiu para a que menos subiu</caption>
                <thead className="border-b border-line text-left text-muted">
                  <tr>
                    <th className="w-10 px-3 py-2.5 font-normal"><span className="sr-only">No gráfico</span></th>
                    <th className="px-3 py-2.5 font-normal">Oferta</th>
                    <th className="px-3 py-2.5 font-normal">Nicho</th>
                    <th className="px-3 py-2.5 text-right font-normal">Ativos</th>
                    <th className="px-3 py-2.5 text-right font-normal">Desde a anterior</th>
                    <th className="px-3 py-2.5 text-right font-normal">No período</th>
                    <th className="px-3 py-2.5 text-right font-normal">Famílias</th>
                    <th className="px-3 py-2.5 text-right font-normal">Preço</th>
                    <th className="px-3 py-2.5 text-right font-normal">Idade</th>
                    <th className="px-3 py-2.5 font-normal"><span className="sr-only">Criar oferta</span></th>
                    <th className="px-3 py-2.5 font-normal"><span className="sr-only">Biblioteca</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((o) => {
                    const p = change.get(o.offer_key);
                    const on = chartKeys.includes(o.offer_key);
                    return (
                      <tr
                        key={o.offer_key}
                        onPointerEnter={() => on && setFocus(o.offer_key)}
                        onPointerLeave={() => setFocus(null)}
                        className={cn("hover:bg-surface-2/60", o.sumiu && "text-muted", highlight === o.offer_key && on && "bg-primary/5")}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={() => toggle(o.offer_key)}
                            aria-label={`Mostrar ${o.oferta} no gráfico`}
                            className="size-4 accent-[var(--primary)]"
                          />
                        </td>
                        <td className="max-w-72 px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium">{o.oferta}</span>
                            {o.nova && <Badge tone="brand">nova</Badge>}
                            {o.sumiu && <Badge>sumiu</Badge>}
                          </div>
                          <p className="truncate text-muted">{o.anunciante}</p>
                        </td>
                        <td className="px-3 py-2.5 text-muted">{o.nicho || "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular">{o.anuncios_ativos.toLocaleString("pt-BR")}</td>
                        <td className={cn("px-3 py-2.5 text-right font-mono tabular", (o.variacao ?? 0) > 0 && "text-primary-ink")}>
                          {signed(o.variacao)} <span className="text-muted">{signedPct(o.variacao_pct)}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular">
                          {p && p.first !== p.last ? <>{signed(p.delta)} <span className="text-muted">{signedPct(p.pct)}</span></> : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular">{o.familias_vivas ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular">{o.preco == null ? "—" : formatMoney(Math.round(o.preco * 100))}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular">{o.idade_dias == null ? "—" : `${o.idade_dias} d`}</td>
                        <td className="px-3 py-2.5 text-right">
                          <Button size="sm" variant="outline" loading={basing === o.offer_key} disabled={!!basing} onClick={() => startFromRadar(o)}>
                            Usar como base
                          </Button>
                        </td>
                        <td className="px-3 py-2.5">
                          <a href={o.link_ad_library} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 whitespace-nowrap text-primary-ink hover:underline">
                            Biblioteca <ArrowUpRight className="size-3.5" />
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {visible.length === 0 && <p className="p-6 text-sm text-muted">Nenhuma oferta com esses filtros.</p>}
          </Card>
        </div>
      )}
    </div>
  );
}
