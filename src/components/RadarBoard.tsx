import { Link } from "react-router-dom";
import { ArrowUpRight, Bookmark, BookmarkCheck } from "lucide-react";
import { meterFill, radarSignal, radarWhy, type ReasonKind, type RadarOffer, type RadarSeries } from "../lib/radar";
import { decisionRead } from "../lib/radarInsights";
import { cn, formatMoney } from "../lib/utils";
import { Button } from "./ui";

// Painel de sinal do radar (direção "instrumento de precisão", seções 12 e 13 do plano): cada oferta é uma
// faixa com o histórico, um medidor de marcas e a leitura em uma palavra. Colunas sem dado não aparecem,
// o destaque só acende quando a oferta sobe ou entra, e as ações aparecem ao passar o mouse ou com o foco.

const TICKS = 24;

const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("pt-BR")}`;
const signedPct = (n: number | null) => (n == null ? "" : ` ${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);

/** Histórico de anúncios ativos em todas as minerações; com uma leitura só, um ponto na régua tracejada. */
function Spark({ points, hot }: { points: (number | null)[]; hot: boolean }) {
  const w = 104;
  const h = 28;
  const vals = points.filter((v): v is number => v != null);
  if (vals.length < 2) {
    return (
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
        <line x1="0" x2={w} y1={h / 2} y2={h / 2} stroke="var(--line-strong)" strokeDasharray="1 4" />
        <circle cx={w - 4} cy={h / 2} r="2.5" fill={hot ? "var(--primary)" : "var(--fg)"} />
      </svg>
    );
  }
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const span = max - min || 1;
  const step = (w - 8) / Math.max(1, points.length - 1);
  const xy = points.map((v, i) => (v == null ? null : [4 + i * step, 4 + (h - 8) * (1 - (v - min) / span)] as const));
  // Quebra a linha onde a oferta não apareceu
  const segments: string[] = [];
  let cur: string[] = [];
  for (const p of xy) {
    if (p) cur.push(`${p[0].toFixed(1)},${p[1].toFixed(1)}`);
    else if (cur.length) { segments.push(cur.join(" ")); cur = []; }
  }
  if (cur.length) segments.push(cur.join(" "));
  const last = [...xy].reverse().find(Boolean)!;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
      <line x1="0" x2={w} y1={h - 1} y2={h - 1} stroke="var(--line)" />
      {segments.map((s, i) => <polyline key={i} points={s} fill="none" stroke="var(--fg)" strokeOpacity={0.55} strokeWidth="1.5" strokeLinejoin="round" />)}
      <circle cx={last[0]} cy={last[1]} r="2.5" fill={hot ? "var(--primary)" : "var(--fg)"} />
    </svg>
  );
}

/** Medidor de marcas, como uma régua: as maiores a cada seis. */
function Meter({ value, max, hot }: { value: number; max: number; hot: boolean }) {
  const n = meterFill(value, max, TICKS);
  return (
    <div aria-hidden="true" className="flex h-5 items-end gap-[2px]">
      {Array.from({ length: TICKS }, (_, i) => (
        <span
          key={i}
          style={{ transitionDelay: `${i * 12}ms` }}
          className={cn(
            "w-[3px] rounded-[1px] motion-safe:transition-colors motion-safe:duration-200",
            i % 6 === 5 ? "h-5" : "h-3",
            i < n ? (hot ? "bg-primary" : "bg-fg") : "bg-line",
          )}
        />
      ))}
    </div>
  );
}

// Etiqueta de evidência de cada motivo (regra do OS): fato medido, hipótese ou alerta
const KIND: Record<ReasonKind, { label: string; cls: string }> = {
  fato: { label: "fato", cls: "bg-fill text-muted" },
  hipotese: { label: "hipótese", cls: "bg-warning/14 text-warning" },
  alerta: { label: "alerta", cls: "bg-danger/12 text-danger" },
};

export interface RadarBoardProps {
  offers: RadarOffer[];
  series: RadarSeries; // anúncios ativos de todas as ofertas visíveis, em todas as datas do período
  period: Map<string, { first: number; last: number; delta: number; pct: number | null }>;
  chartKeys: string[];
  showChartToggle: boolean;
  highlight: string | null;
  basing: string | null;
  onToggle: (key: string) => void;
  onFocus: (key: string | null) => void;
  onBase: (o: RadarOffer) => void;
  /** Mostra Começar e Biblioteca sem precisar de foco ou mouse (vídeo da landing). */
  revealActions?: boolean;
  /** Abre a lista de motivos de uma oferta (vídeo da landing). */
  openWhy?: string | null;
  /** Esconde o nome do anunciante (landing pública) */
  blurAdvertiser?: boolean;
  /** Radar completo: página da oferta, Minha lista e comparação */
  detailHref?: (o: RadarOffer) => string;
  watched?: Set<string>;
  onWatch?: (o: RadarOffer) => void;
  compared?: Set<string>;
  onCompare?: (o: RadarOffer) => void;
}

export function RadarBoard({ offers, series, period, chartKeys, showChartToggle, highlight, basing, onToggle, onFocus, onBase, revealActions, openWhy, blurAdvertiser, detailHref, watched, onWatch, compared, onCompare }: RadarBoardProps) {
  const max = Math.max(1, ...offers.map((o) => o.anuncios_ativos));
  const byKey = new Map(series.lines.map((l) => [l.key, l.points]));

  return (
    <div className="@container border-y border-line-strong">
      {/* Cabeçalho da régua (só em tela larga; no celular cada faixa se explica sozinha) */}
      <div aria-hidden="true" className="hidden grid-cols-[2.25rem_minmax(0,1fr)_6.5rem_7rem_minmax(11rem,13rem)_minmax(0,14rem)] gap-x-4 border-b border-line px-1 py-2 font-mono text-xs text-muted @5xl:grid">
        <span>#</span><span>Oferta</span><span>Sinal</span><span>Histórico</span><span>Anúncios ativos</span><span>Leitura</span>
      </div>
      <ol aria-label="Ofertas do radar">
        {offers.map((o, i) => {
          const sig = radarSignal(o);
          const why = radarWhy(o, byKey.get(o.offer_key) ?? []);
          const read = decisionRead(o, byKey.get(o.offer_key) ?? []);
          const on = chartKeys.includes(o.offer_key);
          const p = period.get(o.offer_key);
          const facts = [
            o.variacao != null && <span key="v" className={cn(sig.hot && o.variacao > 0 && "text-primary-ink")}>{signed(o.variacao)}{signedPct(o.variacao_pct)} desde a anterior</span>,
            p && p.first !== p.last && <span key="p">{signed(p.delta)}{signedPct(p.pct)} no período</span>,
            o.variantes_14d != null && <span key="n">{o.variantes_14d} novos em 14 d</span>,
            o.familias_vivas != null && <span key="f">{o.familias_vivas} famílias</span>,
            o.preco != null && <span key="r">{formatMoney(Math.round(o.preco * 100))}</span>,
            o.idade_dias != null && <span key="i">{o.idade_dias} d no ar</span>,
          ].filter(Boolean);
          return (
            <li
              key={o.offer_key}
              onPointerEnter={() => on && onFocus(o.offer_key)}
              onPointerLeave={() => onFocus(null)}
              className={cn(
                "group relative grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4 gap-y-3 border-b border-line px-1 py-4 last:border-b-0",
                "@5xl:grid-cols-[2.25rem_minmax(0,1fr)_6.5rem_7rem_minmax(11rem,13rem)_minmax(0,14rem)] @5xl:items-center",
                o.sumiu && "opacity-55",
              )}
            >
              {/* Faixa acesa à esquerda: no gráfico e em foco */}
              <span aria-hidden="true" className={cn("absolute inset-y-3 left-[-0.75rem] w-[2px]", highlight === o.offer_key && on ? "bg-primary" : "bg-transparent")} />

              {showChartToggle ? (
                <button
                  type="button"
                  onClick={() => onToggle(o.offer_key)}
                  aria-pressed={on}
                  aria-label={`${on ? "Tirar" : "Mostrar"} ${o.oferta} no gráfico`}
                  title={on ? "No gráfico" : "Fora do gráfico"}
                  className={cn(
                    "h-7 self-start rounded-full border font-mono text-xs tabular @5xl:self-center",
                    on ? "border-fg bg-fg text-bg" : "border-line text-muted hover:border-line-strong hover:text-fg",
                  )}
                >
                  {String(i + 1).padStart(2, "0")}
                </button>
              ) : (
                <span className="pt-0.5 font-mono text-xs text-muted tabular @5xl:pt-0">{String(i + 1).padStart(2, "0")}</span>
              )}

              <div className="min-w-0">
                {detailHref ? (
                  <Link to={detailHref(o)} className="block truncate font-medium hover:text-primary-ink hover:underline">{o.oferta}</Link>
                ) : (
                  <p className="truncate font-medium">{o.oferta}</p>
                )}
                <p className="truncate text-sm text-muted">
                  {blurAdvertiser ? <><span aria-hidden="true" className="blur-[5px] select-none">{o.anunciante}</span><span className="sr-only">anunciante oculto</span></> : o.anunciante}
                  {o.nicho ? <> · {o.nicho}</> : null}
                </p>
                {/* Por que esta oferta: a leitura e o motivo mais forte; a lista inteira abre embaixo */}
                <p className="mt-1.5 text-sm">
                  <span className={cn("font-medium", read.tone === "go" ? "text-primary-ink" : read.tone === "stop" ? "text-danger" : "text-fg")} title={`Hipótese: ${read.text}`}>{read.title}</span>
                  <span className="text-muted"> · {why.reasons[0].text}</span>
                </p>
                {why.reasons.length > 1 && (
                  <details className="group/why mt-1" open={openWhy === o.offer_key || undefined}>
                    <summary className="w-fit cursor-pointer list-none text-sm text-primary-ink hover:underline [&::-webkit-details-marker]:hidden">
                      <span className="group-open/why:hidden">Ver os {why.reasons.length} motivos</span>
                      <span className="hidden group-open/why:inline">Fechar os motivos</span>
                    </summary>
                    <p className="mt-2 text-sm"><span className="rounded-full bg-warning/14 px-2 py-px text-xs text-warning">hipótese</span> {read.text}</p>
                    <ul className="mt-2 space-y-1.5">
                      {why.reasons.map((r) => (
                        <li key={r.text} className="flex items-start gap-2 text-sm">
                          <span className={cn("mt-px shrink-0 rounded-full px-2 py-px text-xs", KIND[r.kind].cls)}>{KIND[r.kind].label}</span>
                          <span>{r.text}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>

              {/* No celular, sinal + histórico + medidor viram uma linha só, abaixo do nome */}
              <div className="col-span-2 col-start-1 flex flex-wrap items-center gap-x-4 gap-y-2 pl-[3.25rem] @5xl:contents">
                <p title={sig.hint} className={cn("font-mono text-xs ", sig.hot ? "text-primary-ink" : "text-muted")}>
                  <span className="sr-only">Sinal: </span>{sig.label}
                </p>
                <div className="hidden sm:block"><Spark points={byKey.get(o.offer_key) ?? []} hot={sig.hot} /></div>
                <div className="flex items-center gap-3">
                  <Meter value={o.anuncios_ativos} max={max} hot={sig.hot} />
                  <span className="font-mono text-xl tabular">{o.anuncios_ativos.toLocaleString("pt-BR")}<span className="sr-only"> anúncios ativos</span></span>
                </div>
                <div className="min-w-0 space-y-1.5">
                  {facts.length > 0 && (
                    <p className="flex flex-wrap gap-x-1.5 font-mono text-xs text-muted tabular">
                      {facts.map((f, k) => <span key={k} className="whitespace-nowrap">{k > 0 && <span aria-hidden="true" className="mr-1.5 text-line-strong">·</span>}{f}</span>)}
                    </p>
                  )}
                  <div className={cn("flex items-center gap-3 transition-opacity duration-150", !revealActions && "@5xl:opacity-0 @5xl:group-hover:opacity-100 @5xl:group-focus-within:opacity-100 [@media(hover:none)]:opacity-100")}>
                    <Button size="sm" variant="outline" loading={basing === o.offer_key} disabled={!!basing} onClick={() => onBase(o)} data-film-target={i === 0 ? "modelar" : undefined} title="Cria a oferta com o DNA desta referência">Começar esta oferta</Button>
                    {onWatch && (
                      <button type="button" onClick={() => onWatch(o)} aria-pressed={watched?.has(o.offer_key)}
                        className={cn("inline-flex items-center gap-1 text-sm whitespace-nowrap", watched?.has(o.offer_key) ? "text-primary-ink" : "text-muted hover:text-fg")}>
                        {watched?.has(o.offer_key) ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />}
                        {watched?.has(o.offer_key) ? "Na lista" : "Salvar"}
                      </button>
                    )}
                    {onCompare && (
                      <button type="button" onClick={() => onCompare(o)} aria-pressed={compared?.has(o.offer_key)}
                        className={cn("text-sm whitespace-nowrap", compared?.has(o.offer_key) ? "text-primary-ink" : "text-muted hover:text-fg")}>
                        {compared?.has(o.offer_key) ? "Comparando" : "Comparar"}
                      </button>
                    )}
                    {/* Com o anunciante oculto (landing pública), o link da Biblioteca entregaria quem é */}
                    {!blurAdvertiser && (
                      <a href={o.link_ad_library} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-sm whitespace-nowrap text-muted hover:text-fg">
                        Biblioteca <ArrowUpRight className="size-3.5" /><span className="sr-only">(abre em nova aba)</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
