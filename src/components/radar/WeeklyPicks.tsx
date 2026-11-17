import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck } from "lucide-react";
import type { RadarOffer } from "../../lib/radar";
import { decisionRead, type WeeklyPick } from "../../lib/radarInsights";
import { DecisionNote } from "./DecisionNote";
import { cn, formatMoney } from "../../lib/utils";
import { radarOfferHref } from "../../state/useRadarData";
import { Button, Card } from "../ui";
import { MiniSpark } from "./MiniSpark";

// As 3 da semana (16/11/2026): a curadoria pronta, para quem abre o radar e quer decidir em minutos.
// Só leitura forte, com 7 dias ou mais e uma por nicho (regras em radarInsights.weeklyPicks).
export function WeeklyPicks({ picks, points, watched, onWatch, onStart, basing, mine = [] }: {
  picks: WeeklyPick[];
  points: Map<string, (number | null)[]>;
  watched: Set<string>;
  onWatch: (o: RadarOffer) => void;
  onStart: (o: RadarOffer) => void;
  basing: string | null;
  mine?: string[]; // nichos de interesse (aparecem na frente e com a marca)
}) {
  const isMine = (n: string) => mine.some((m) => m.toLowerCase() === n.trim().toLowerCase());
  if (!picks.length) return null;
  return (
    <section aria-labelledby="as-da-semana" className="@container">
      <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <h2 id="as-da-semana" className="font-display text-2xl font-bold">{picks.length === 1 ? "A da semana" : `As ${picks.length} da semana`}</h2>
        <p className="text-sm text-muted">{mine.length ? "Seus nichos primeiro. " : ""}Subindo há mais leituras, com 7 dias ou mais no ar, uma por nicho.</p>
      </div>
      <div className="grid gap-3 @2xl:grid-cols-2 @4xl:grid-cols-3">
        {picks.map(({ offer: o, why, streak }, i) => (
          <Card key={o.offer_key} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="font-display text-3xl font-bold text-primary-ink tabular">{i + 1}</span>
              <MiniSpark points={points.get(o.offer_key) ?? []} hot width={110} height={34} />
            </div>
            <Link to={radarOfferHref(o.offer_key)} className="mt-3 font-display text-lg leading-snug font-bold hover:text-primary-ink hover:underline">{o.oferta}</Link>
            <p className="text-sm text-muted">{o.nicho || "Sem nicho"}{isMine(o.nicho) && <span className="ml-1.5 rounded-full bg-primary/12 px-2 py-px text-xs text-primary-ink">seu nicho</span>}{o.preco != null ? ` · ${formatMoney(Math.round(o.preco * 100))}` : ""}</p>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[["anúncios", o.anuncios_ativos.toLocaleString("pt-BR")], ["na semana", o.variacao != null ? `${o.variacao > 0 ? "+" : ""}${o.variacao}` : "—"], ["leituras ↑", String(streak)]].map(([k, v]) => (
                <div key={k} className="min-w-0 rounded-[10px] bg-fill/60 px-1 py-2"><dd className="font-mono text-lg tabular">{v}</dd><dt className="truncate text-xs text-muted">{k}</dt></div>
              ))}
            </dl>
            <DecisionNote read={decisionRead(o, points.get(o.offer_key) ?? [])} className="mt-4" />
            <ul className="mt-3 flex-1 space-y-1 text-sm text-muted">
              {why.reasons.slice(0, 2).map((r) => <li key={r.text} className={cn(r.kind === "alerta" && "text-danger")}>· {r.text}</li>)}
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Button size="sm" loading={basing === o.offer_key} disabled={!!basing} onClick={() => onStart(o)}>Começar esta oferta</Button>
              <Button size="sm" variant="ghost" onClick={() => onWatch(o)} aria-pressed={watched.has(o.offer_key)}>
                {watched.has(o.offer_key) ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />} {watched.has(o.offer_key) ? "Na lista" : "Salvar"}
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}
