import { Link } from "react-router-dom";
import { Bookmark, Trash2 } from "lucide-react";
import { WATCH_LABEL, type RadarOffer, type RadarWatch, type WatchStatus } from "../../lib/radar";
import { cn, formatDate } from "../../lib/utils";
import { radarOfferHref } from "../../state/useRadarData";
import { EmptyState, Select, Textarea } from "../ui";
import { MiniSpark } from "./MiniSpark";

// Minha lista (16/11/2026): as ofertas que o cliente está acompanhando, testando ou descartou, com nota e o que
// cada uma fez na última mineração. É a gestão do radar: decide, anota e volta na próxima leitura.
export function WatchList({ watch, offers, points, onSave, onRemove }: {
  watch: RadarWatch[];
  offers: RadarOffer[];
  points: Map<string, (number | null)[]>;
  onSave: (key: string, patch: { status?: WatchStatus; nota?: string }) => void;
  onRemove: (o: RadarOffer) => void;
}) {
  const byKey = new Map(offers.map((o) => [o.offer_key, o]));
  if (!watch.length) {
    return <EmptyState icon={<Bookmark className="size-5" />} title="Sua lista está vazia" text="Clique em Salvar numa oferta do radar para acompanhar o que ela faz a cada mineração, com status e nota." />;
  }
  const groups: WatchStatus[] = ["testando", "acompanhando", "descartada"];
  return (
    <div className="space-y-8">
      {groups.map((g) => {
        const items = watch.filter((w) => w.status === g && byKey.has(w.offer_key));
        if (!items.length) return null;
        return (
          <section key={g}>
            <h3 className="mb-2 font-display text-lg font-bold">{WATCH_LABEL[g]} <span className="text-muted">{items.length}</span></h3>
            <ul className="divide-y divide-line rounded-[var(--radius-panel)] bg-surface">
              {items.map((w) => {
                const o = byKey.get(w.offer_key)!;
                const up = (o.variacao ?? 0) > 0;
                return (
                  <li key={w.offer_key} className="grid gap-4 p-4 md:grid-cols-[minmax(0,1fr)_120px_minmax(0,1.2fr)_auto] md:items-start">
                    <div className="min-w-0">
                      <Link to={radarOfferHref(o.offer_key)} className="block truncate font-medium hover:text-primary-ink hover:underline">{o.oferta}</Link>
                      <p className="truncate text-sm text-muted">{o.anunciante}{o.nicho ? ` · ${o.nicho}` : ""}</p>
                      <p className={cn("mt-1 font-mono text-sm tabular", o.sumiu ? "text-danger" : up ? "text-primary-ink" : "text-muted")}>
                        {o.sumiu ? "sumiu na última mineração" : `${o.anuncios_ativos} anúncios${o.variacao != null ? ` · ${o.variacao > 0 ? "+" : ""}${o.variacao} na leitura` : ""}`}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">Na lista desde {formatDate(w.created_at)}</p>
                    </div>
                    <MiniSpark points={points.get(o.offer_key) ?? []} hot={up} width={120} height={36} />
                    <Textarea
                      aria-label={`Nota sobre ${o.oferta}`}
                      defaultValue={w.nota}
                      maxLength={2000}
                      placeholder="Nota: o que viu, o que vai testar, por que descartou"
                      className="min-h-16 text-sm"
                      onBlur={(e) => { if (e.target.value !== w.nota) onSave(w.offer_key, { nota: e.target.value }); }}
                    />
                    <div className="flex items-center gap-2 md:flex-col md:items-end">
                      <Select aria-label="Status" value={w.status} onChange={(e) => onSave(w.offer_key, { status: e.target.value as WatchStatus })} className="w-auto">
                        {groups.map((s) => <option key={s} value={s}>{WATCH_LABEL[s]}</option>)}
                      </Select>
                      <button onClick={() => onRemove(o)} className="rounded-full p-2 text-muted hover:bg-fill hover:text-danger" aria-label={`Tirar ${o.oferta} da lista`}><Trash2 className="size-4" /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
