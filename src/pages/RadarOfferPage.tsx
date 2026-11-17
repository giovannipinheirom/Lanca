import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ArrowUpRight, Bookmark, BookmarkCheck, Info } from "lucide-react";
import { fmtDay, METRIC_LABEL, radarSeries, radarWhy, WATCH_LABEL, type RadarMetric, type ReasonKind, type WatchStatus } from "../lib/radar";
import { decisionRead, offerHistory } from "../lib/radarInsights";
import { DecisionNote } from "../components/radar/DecisionNote";
import { cn, errorMessage, formatMoney } from "../lib/utils";
import { createOfferFromRadar, radarOfferHref, useRadarData } from "../state/useRadarData";
import { useTabTitle } from "../state/tabsContext";
import { Button, Card, EmptyState, Select, Spinner, Textarea } from "../components/ui";
import { RadarChart } from "../components/RadarChart";
import { MiniSpark } from "../components/radar/MiniSpark";

// Página de uma oferta do radar (16/11/2026): tudo o que a mineração sabe dela, leitura por leitura, para decidir
// se vale começar. Os números saem das leituras (nada inventado); o porquê leva a etiqueta de evidência.

const KIND: Record<ReasonKind, { label: string; cls: string }> = {
  fato: { label: "fato", cls: "bg-fill text-muted" },
  hipotese: { label: "hipótese", cls: "bg-warning/14 text-warning" },
  alerta: { label: "alerta", cls: "bg-danger/12 text-danger" },
};
const n = (v: number | null | undefined, signed = false) => (v == null ? "—" : `${signed && v > 0 ? "+" : ""}${v.toLocaleString("pt-BR")}`);
const day = (d: string | null) => fmtDay(d, { day: "2-digit", month: "2-digit", year: "2-digit" });

export default function RadarOfferPage() {
  const { key = "" } = useParams();
  const offerKey = decodeURIComponent(key);
  const { access, snaps, offers, points, watch, watched, saveWatch, toggleWatch } = useRadarData();
  const [metric, setMetric] = useState<RadarMetric>("anuncios_ativos");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const o = offers?.find((x) => x.offer_key === offerKey);
  useTabTitle(o?.oferta);
  const h = useMemo(() => (snaps ? offerHistory(snaps, offerKey) : null), [snaps, offerKey]);
  const w = watch.find((x) => x.offer_key === offerKey);

  if (!access) return <EmptyState icon={<Info className="size-5" />} title="O radar é do plano com radar" text="Assine para ver o histórico de cada oferta." action={<Link to="/radar"><Button variant="soft">Abrir o radar</Button></Link>} />;
  if (!offers || !snaps || !h) return <div className="flex min-h-60 items-center justify-center"><Spinner /></div>;
  if (!o) return <EmptyState icon={<Info className="size-5" />} title="Oferta não encontrada no radar" text="Ela pode ter saído das minerações." action={<Link to="/radar"><Button variant="soft">Voltar ao radar</Button></Link>} />;

  const why = radarWhy(o, points.get(o.offer_key) ?? []);
  const series = radarSeries(snaps, metric, [o.offer_key]);
  const sameNiche = offers.filter((x) => x.nicho && x.nicho === o.nicho && x.offer_key !== o.offer_key && !x.sumiu).sort((a, b) => (b.variacao ?? -1e9) - (a.variacao ?? -1e9)).slice(0, 5);
  const prices = [...new Set(h.rows.filter((r) => r.preco != null).map((r) => r.preco!))];

  async function start() {
    setBusy(true);
    try {
      const id = await createOfferFromRadar(o!);
      if (watched.has(o!.offer_key)) await saveWatch(o!.offer_key, { status: "testando" });
      navigate(`/ofertas/${id}`);
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  }

  const kpis: [string, string, string?][] = [
    ["Anúncios ativos", n(o.anuncios_ativos)],
    ["Na última leitura", `${n(o.variacao, true)}${o.variacao_pct != null ? ` (${o.variacao_pct > 0 ? "+" : ""}${Math.round(o.variacao_pct)}%)` : ""}`],
    ["Leituras seguidas subindo", String(h.streak)],
    ["Desde que entrou", `${n(h.totalDelta, true)}${h.totalPct != null ? ` (${h.totalPct > 0 ? "+" : ""}${Math.round(h.totalPct)}%)` : ""}`],
    ["Pico", h.peak ? `${h.peak.value}` : "—", h.peak ? `em ${day(h.peak.data)}` : undefined],
    ["No radar", `${h.readings} ${h.readings === 1 ? "leitura" : "leituras"}`, `desde ${day(h.first)}`],
    ["Dias no ar", n(o.idade_dias)],
    ["Preço", o.preco == null ? "—" : formatMoney(Math.round(o.preco * 100)), prices.length > 1 ? `mudou ${h.priceChanges}x` : undefined],
  ];

  return (
    <div className="space-y-8">
      <div>
        <Link to="/radar" className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Radar</Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold md:text-4xl">{o.oferta}</h1>
            <p className="mt-1 text-base text-muted">{o.anunciante}{o.nicho ? ` · ${o.nicho}` : ""}</p>
            <p className="mt-2 text-base"><span className={cn("font-medium", why.strong ? "text-primary-ink" : o.sumiu ? "text-danger" : "text-fg")}>{why.verdict}</span></p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button loading={busy} onClick={start}>Começar esta oferta</Button>
            <Button variant="outline" onClick={() => toggleWatch(o)} aria-pressed={watched.has(o.offer_key)}>
              {watched.has(o.offer_key) ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />} {watched.has(o.offer_key) ? "Na lista" : "Salvar na lista"}
            </Button>
          </div>
        </div>
        {/* Os links que a mineração trouxe: um anúncio, o site de destino e todos os anúncios da página */}
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {o.link_anuncio && <a href={o.link_anuncio} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary-ink hover:underline">Ver um anúncio <ArrowUpRight className="size-3.5" /></a>}
          {o.url_destino && <a href={o.url_destino} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary-ink hover:underline">Site de destino <ArrowUpRight className="size-3.5" /></a>}
          <a href={o.link_ad_library} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary-ink hover:underline">Todos os anúncios na Biblioteca <ArrowUpRight className="size-3.5" /></a>
          {o.url_destino && <span className="text-muted">{new URL(o.url_destino).hostname}</span>}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-panel)] bg-line sm:grid-cols-4">
        {kpis.map(([k, v, sub]) => (
          <div key={k} className="bg-surface p-4">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="mt-1 font-mono text-2xl tabular">{v}</dd>
            {sub && <dd className="text-xs text-muted">{sub}</dd>}
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="p-4 md:p-5">
          <div className="mb-2 flex items-center gap-2">
            <Select aria-label="Métrica" value={metric} onChange={(e) => setMetric(e.target.value as RadarMetric)} className="h-8 w-auto text-sm">
              {(Object.keys(METRIC_LABEL) as RadarMetric[]).map((m) => <option key={m} value={m}>{METRIC_LABEL[m]}</option>)}
            </Select>
            <p className="text-sm font-medium">por mineração</p>
          </div>
          {series.dates.length > 1 ? (
            <RadarChart series={series} focus={o.offer_key} onFocus={() => {}} label={`${METRIC_LABEL[metric]} de ${o.oferta} por mineração; os números estão na tabela.`} />
          ) : (
            <p className="flex min-h-40 items-center justify-center text-sm text-muted">O gráfico aparece a partir da segunda mineração.</p>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="font-display text-lg font-bold">O que isso sugere</h2>
            <DecisionNote read={decisionRead(o, points.get(o.offer_key) ?? [])} className="mt-3" />
          </Card>
          <Card className="p-5">
            <h2 className="font-display text-lg font-bold">Por que está aqui</h2>
            <ul className="mt-3 space-y-2">
              {why.reasons.map((r) => (
                <li key={r.text} className="flex items-start gap-2 text-sm">
                  <span className={cn("mt-px shrink-0 rounded-full px-2 py-px text-xs", KIND[r.kind].cls)}>{KIND[r.kind].label}</span>
                  <span>{r.text}</span>
                </li>
              ))}
            </ul>
          </Card>
          {w && (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg font-bold">Na sua lista</h2>
                <Select aria-label="Status" value={w.status} onChange={(e) => saveWatch(o.offer_key, { status: e.target.value as WatchStatus })} className="h-8 w-auto text-sm">
                  {(Object.keys(WATCH_LABEL) as WatchStatus[]).map((s) => <option key={s} value={s}>{WATCH_LABEL[s]}</option>)}
                </Select>
              </div>
              <Textarea key={w.offer_key} defaultValue={w.nota} maxLength={2000} placeholder="Nota: o que viu, o que vai testar" className="mt-3 min-h-20 text-sm"
                onBlur={(e) => { if (e.target.value !== w.nota) saveWatch(o.offer_key, { nota: e.target.value }); }} />
            </Card>
          )}
        </div>
      </div>

      <section>
        <h2 className="mb-3 font-display text-xl font-bold">Leitura por leitura</h2>
        <div className="overflow-x-auto rounded-[var(--radius-panel)] bg-surface scroll-thin">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-line text-left text-muted">
              <tr>{["Mineração", "Anúncios ativos", "Variação", "Famílias", "Criativos novos (14 d)", "Dias no ar", "Preço"].map((t) => <th key={t} className="px-4 py-3 font-normal">{t}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...h.rows].reverse().map((r) => (
                <tr key={r.data} className={cn(!r.present && "text-muted")}>
                  <td className="px-4 py-2.5 font-mono tabular">{day(r.data)}</td>
                  {r.present ? (
                    <>
                      <td className="px-4 py-2.5 font-mono tabular">{n(r.anuncios_ativos)}</td>
                      <td className={cn("px-4 py-2.5 font-mono tabular", (r.delta ?? 0) > 0 ? "text-primary-ink" : (r.delta ?? 0) < 0 ? "text-danger" : "")}>
                        {r.delta == null ? "entrou" : `${n(r.delta, true)}${r.pct != null ? ` (${r.pct > 0 ? "+" : ""}${Math.round(r.pct)}%)` : ""}`}
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular">{n(r.familias_vivas)}</td>
                      <td className="px-4 py-2.5 font-mono tabular">{n(r.variantes_14d)}</td>
                      <td className="px-4 py-2.5 font-mono tabular">{n(r.idade_dias)}</td>
                      <td className="px-4 py-2.5 font-mono tabular">{r.preco == null ? "—" : formatMoney(Math.round(r.preco * 100))}</td>
                    </>
                  ) : (
                    <td colSpan={6} className="px-4 py-2.5">não apareceu nesta mineração</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {sameNiche.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-xl font-bold">No mesmo nicho</h2>
          <ul className="divide-y divide-line rounded-[var(--radius-panel)] bg-surface">
            {sameNiche.map((x) => (
              <li key={x.offer_key} className="flex items-center gap-4 px-4 py-3">
                <Link to={radarOfferHref(x.offer_key)} className="min-w-0 flex-1 truncate font-medium hover:text-primary-ink hover:underline">{x.oferta}</Link>
                <MiniSpark points={points.get(x.offer_key) ?? []} hot={(x.variacao ?? 0) > 0} />
                <span className="w-24 text-right font-mono text-sm tabular">{x.anuncios_ativos} <span className="text-muted">({n(x.variacao, true)})</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="font-mono text-xs text-muted">A contagem é um mínimo (só o que carregou na Biblioteca de Anúncios). É sinal de escala, não prova de venda.</p>
    </div>
  );
}
