import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, BellRing, ChevronRight, Info } from "lucide-react";
import { useApp } from "../../state/appContext";
import { createOfferFromRadar, radarOfferHref, useRadarData } from "../../state/useRadarData";
import { fmtDay, nextMiningDate, radarSummary, risingStreak, type RadarOffer } from "../../lib/radar";
import { decisionRead, nicheTrends, panelOffers, watchChanges, weeklyPicks } from "../../lib/radarInsights";
import { cn, errorMessage } from "../../lib/utils";
import { Card, EmptyState, Spinner } from "../ui";
import { WeeklyPicks } from "./WeeklyPicks";

// Início de quem tem o radar (pedido do Giovanni, 20/11/2026): a mineração da semana no centro. Primeiro os números
// da última leitura, depois as 3 da semana, quem está subindo, o que mudou na lista e os nichos em alta.

const signed = (n: number | null | undefined) => (n == null ? "—" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("pt-BR")}`);
const pct = (n: number | null | undefined) => (n == null ? "" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(Math.round(n))}%`);
const TONE = { go: "text-success", wait: "text-warning", stop: "text-danger" } as const;

function Stat({ label, value, hint, to, accent }: { label: string; value: string | number; hint: string; to: string; accent?: boolean }) {
  return (
    <Link to={to} className="group press flex min-w-0 flex-col rounded-[var(--radius-panel)] bg-surface p-4 shadow-[var(--shadow-hairline)] hover:bg-surface-2 md:p-5">
      <span className="text-sm text-muted">{label}</span>
      <span className={cn("mt-1 font-mono text-3xl font-semibold tabular md:text-[40px] md:leading-[1.1]", accent && "text-primary-ink")}>{value}</span>
      <span className="mt-auto flex items-center gap-1 pt-2 text-xs text-muted">
        <span className="truncate">{hint}</span>
        <ChevronRight className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
      </span>
    </Link>
  );
}

function SectionTitle({ id, title, link, to }: { id: string; title: string; link?: string; to?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 id={id} className="font-display text-2xl font-semibold">{title}</h2>
      {link && to && <Link to={to} className="flex items-center gap-0.5 text-sm text-primary-ink hover:underline">{link} <ChevronRight className="size-4" /></Link>}
    </div>
  );
}

export function WeekHome({ next }: { next?: ReactNode }) {
  const { profile } = useApp();
  const { status, snaps, offers, points, watch, watched, saveWatch, toggleWatch } = useRadarData();
  const navigate = useNavigate();
  const [basing, setBasing] = useState<string | null>(null);
  const mine = useMemo(() => profile?.nichos_interesse ?? [], [profile?.nichos_interesse]);

  const list = useMemo(() => offers ?? [], [offers]);
  const picks = useMemo(() => weeklyPicks(list, points, 3, mine), [list, points, mine]);
  const rising = useMemo(() => panelOffers(list, "subindo"), [list]);
  const changes = useMemo(() => watchChanges(list, watch).filter((c) => c.kind !== "estavel"), [list, watch]);
  const niches = useMemo(() => nicheTrends(snaps ?? [], list).niches.filter((n) => (n.delta ?? 0) > 0).sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0)).slice(0, 5), [snaps, list]);
  const summary = radarSummary(list);
  const live = list.filter((o) => !o.sumiu).length;
  const runs = new Set((snaps ?? []).map((s) => s.data)).size;
  const last = status?.last_date ?? null;

  async function start(o: RadarOffer) {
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

  if (offers === null) return <div className="flex min-h-60 items-center justify-center"><Spinner /></div>;
  if (!list.length) {
    return <EmptyState icon={<Info className="size-5" />} title="Nenhuma mineração ainda" text="Os números da semana aparecem aqui depois que a primeira mineração sobe (segunda e quinta)." />;
  }

  return (
    <div className="space-y-10">
      {/* Cabeçalho: de quando é a leitura e quando vem a próxima */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="mb-1 text-sm font-medium text-muted">Esta semana no radar</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight first-letter:uppercase md:text-[40px] md:leading-[1.1]">
            Mineração de {last ? fmtDay(last, { weekday: "short", day: "numeric", month: "long" }) : "—"}
          </h1>
          <p className="mt-2 text-base text-muted md:text-lg">
            {last && <>Próxima leitura <span className="text-fg first-letter:uppercase">{fmtDay(nextMiningDate(last), { weekday: "long", day: "numeric", month: "numeric" })}</span>. </>}
            {runs > 1 ? `Comparado com a leitura anterior. ${runs} leituras no histórico.` : "A variação aparece a partir da 2ª leitura."}
          </p>
        </div>
        <Link to="/radar" className="press inline-flex h-10 items-center gap-1.5 rounded-full bg-primary px-5 text-sm font-medium text-on-primary hover:brightness-[1.06]">
          Abrir o radar completo <ArrowRight className="size-4" />
        </Link>
      </header>

      {/* O próximo passo da pessoa (a primeira semana guiada), logo abaixo da data */}
      {next}

      {/* Os números da leitura: cada um abre o painel correspondente */}
      <section aria-label="Números da última leitura" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Stat label="Ofertas no ar" value={live} hint="Todas as ofertas" to="/radar?painel=todas" />
        <Stat label="Subindo" value={rising.length} hint="Ganharam anúncios" to="/radar" accent />
        <Stat label="Entraram agora" value={summary.entered} hint="Primeira vez no radar" to="/radar?painel=novas" />
        <Stat label="Caíram mais de 50%" value={summary.fell} hint="Perdendo força" to="/radar?painel=esfriando" />
        <Stat label="Saíram do ar" value={summary.gone} hint="Não apareceram" to="/radar?painel=sumiram" />
      </section>

      {/* O que mudou na Minha lista desde a leitura anterior */}
      {changes.length > 0 && (
        <Link to="/radar?ver=lista" className="flex flex-wrap items-center gap-3 rounded-[var(--radius-panel)] bg-primary/8 px-5 py-4 text-sm hover:bg-primary/12">
          <BellRing className="size-5 text-primary-ink" />
          <span className="min-w-0 flex-1">
            <span className="font-medium">{changes.length === 1 ? "1 oferta da sua lista mudou" : `${changes.length} ofertas da sua lista mudaram`}</span>
            <span className="text-muted"> · {changes.slice(0, 2).map((c) => c.text).join(" · ")}</span>
          </span>
          <span className="text-primary-ink">Ver a lista</span>
        </Link>
      )}

      <section aria-label="As 3 da semana">
        <WeeklyPicks picks={picks} points={points} watched={watched} onWatch={toggleWatch} onStart={start} basing={basing} mine={mine} />
      </section>

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-6">
        {/* Quem está subindo: a tabela curta, com a leitura de decisão */}
        <section aria-labelledby="subindo-agora" className="min-w-0">
          <SectionTitle id="subindo-agora" title="Subindo agora" link={`Ver as ${rising.length}`} to="/radar" />
          <Card className="overflow-hidden">
            <div className="hidden grid-cols-[minmax(0,1fr)_88px_92px_120px] gap-3 border-b border-line px-5 py-2.5 text-xs text-muted md:grid">
              <span>Oferta</span><span className="text-right">Anúncios</span><span className="text-right">Variação</span><span>O que sugere</span>
            </div>
            <ul className="divide-y divide-line">
              {rising.slice(0, 8).map((o) => {
                const pts = points.get(o.offer_key) ?? [];
                const read = decisionRead(o, pts);
                const streak = risingStreak(pts);
                return (
                  <li key={o.offer_key}>
                    <Link to={radarOfferHref(o.offer_key)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-5 py-3 hover:bg-surface-2 md:grid-cols-[minmax(0,1fr)_88px_92px_120px]">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{o.oferta}</span>
                        <span className="block truncate text-xs text-muted">{o.nicho || "sem nicho"}{streak >= 2 ? ` · sobe há ${streak} leituras` : ""}</span>
                      </span>
                      <span className="hidden text-right font-mono tabular md:block">{o.anuncios_ativos.toLocaleString("pt-BR")}</span>
                      <span className="text-right font-mono tabular text-success">
                        {signed(o.variacao)} <span className="text-xs text-muted md:block">{pct(o.variacao_pct)}</span>
                      </span>
                      <span className={cn("col-span-2 text-xs font-medium md:col-span-1 md:text-sm", TONE[read.tone])}>{read.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {rising.length === 0 && <p className="p-5 text-sm text-muted">Nenhuma oferta ganhou anúncios nesta leitura.</p>}
          </Card>
          <p className="mt-2 text-xs text-muted">A contagem é um mínimo (o que carregou na Biblioteca de Anúncios). É sinal de escala, não prova de venda.</p>
        </section>

        <div className="space-y-10 xl:space-y-6">
          <section aria-labelledby="nichos-alta">
            <SectionTitle id="nichos-alta" title="Nichos em alta" link="Todos" to="/radar?ver=nichos" />
            <Card className="divide-y divide-line">
              {niches.map((n) => (
                <div key={n.nicho} className="flex items-center gap-3 px-5 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{n.nicho}{mine.some((m) => m.toLowerCase() === n.nicho.toLowerCase()) && <span className="ml-1.5 rounded-full bg-primary/12 px-1.5 text-[11px] text-primary-ink">seu</span>}</span>
                    <span className="block text-xs text-muted">{n.offers} {n.offers === 1 ? "oferta" : "ofertas"} · {n.last.toLocaleString("pt-BR")} anúncios</span>
                  </span>
                  <span className="font-mono text-sm tabular text-success">{signed(n.delta)}</span>
                </div>
              ))}
              {niches.length === 0 && <p className="px-5 py-4 text-sm text-muted">Nenhum nicho cresceu nesta leitura.</p>}
            </Card>
          </section>

          <section aria-labelledby="minha-lista">
            <SectionTitle id="minha-lista" title="Minha lista" link={watch.length ? `Abrir (${watch.length})` : undefined} to="/radar?ver=lista" />
            {watch.length === 0 ? (
              <Card className="p-5 text-sm">
                <p className="font-medium">Salve as ofertas que te interessam</p>
                <p className="mt-1 text-muted">Toque em "Salvar" numa das 3 da semana ou no radar. Quando a próxima leitura subir, o sino avisa o que mudou nelas.</p>
              </Card>
            ) : (
              <Card className="divide-y divide-line">
                {watch.slice(0, 5).map((w) => {
                  const o = list.find((x) => x.offer_key === w.offer_key);
                  return (
                    <Link key={w.offer_key} to={radarOfferHref(w.offer_key)} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2">
                      <span className="min-w-0 flex-1 truncate">{o?.oferta ?? "Oferta fora do radar"}</span>
                      <span className={cn("font-mono text-sm tabular", (o?.variacao ?? 0) > 0 ? "text-success" : (o?.variacao ?? 0) < 0 ? "text-danger" : "text-muted")}>{o?.sumiu ? "saiu" : signed(o?.variacao)}</span>
                    </Link>
                  );
                })}
              </Card>
            )}
          </section>
        </div>
      </div>

      {!mine.length && (
        <p className="text-sm text-muted">
          Escolha os nichos que você acompanha e eles passam a vir primeiro nas 3 da semana. <Link to="/radar" className="text-primary-ink hover:underline">Escolher nichos</Link>
        </p>
      )}
    </div>
  );
}
