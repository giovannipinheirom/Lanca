import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Columns3, List, Plus, Radar as RadarIcon } from "lucide-react";
import { backend } from "../../lib/backend";
import { dnaCompleteness, phaseLabel, PHASES } from "../../lib/offerMethod";
import type { Offer } from "../../lib/types";
import { cn } from "../../lib/utils";
import { Badge, Button, EmptyState, PageHeader, Spinner } from "../../components/ui";
import { PhaseRail } from "../../components/offers/PhaseRail";
import { NewOfferModal } from "../../components/offers/NewOfferModal";
import { offerVt } from "../../lib/viewTransition";

// Minhas ofertas (seção 5): lista e quadro por fase. O título do card continua no cabeçalho da página da oferta
// (View Transitions, seção 13.2-1).

type View = "lista" | "quadro";
const readView = (): View => {
  try { return localStorage.getItem("lanca-offers-view") === "quadro" ? "quadro" : "lista"; } catch { return "lista"; }
};
const ago = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "hoje" : d === 1 ? "ontem" : `há ${d} dias`;
};

function OfferMeta({ o }: { o: Offer }) {
  const pct = Math.round(dnaCompleteness(o.dna) * 100);
  return (
    <p className="font-mono text-xs text-muted">
      DNA {pct}% · {o.origem === "radar" ? "do radar" : "do zero"} · {ago(o.updated_at)}
    </p>
  );
}

export default function OffersList() {
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [view, setView] = useState<View>(readView);
  const [showArchived, setShowArchived] = useState(false);
  const [newOpen, setNewOpen] = useState(false);

  useEffect(() => { backend.listOffers().then(setOffers).catch(() => setOffers([])); }, []);
  useEffect(() => { try { localStorage.setItem("lanca-offers-view", view); } catch { /* sem armazenamento */ } }, [view]);

  const visible = useMemo(() => (offers ?? []).filter((o) => showArchived || !o.archived_at), [offers, showArchived]);
  const archived = (offers ?? []).filter((o) => o.archived_at).length;

  return (
    <div>
      <PageHeader
        eyebrow="Ofertas"
        title="Minhas ofertas"
        subtitle="Cada oferta avança por fases. Na passagem, o app pede o checklist do portão e guarda o que foi decidido."
        actions={<Button onClick={() => setNewOpen(true)}><Plus className="size-4" /> Nova oferta</Button>}
      />

      {offers === null ? (
        <div className="flex min-h-60 items-center justify-center"><Spinner /></div>
      ) : offers.length === 0 ? (
        <EmptyState
          icon={<RadarIcon className="size-5" />}
          title="Nenhuma oferta ainda"
          text="Comece por uma oferta que já está escalando (Radar > Usar como base) ou crie uma do zero."
          action={
            <div className="flex gap-2">
              <Link to="/radar" className="press inline-flex h-9 items-center rounded-[var(--radius-control)] bg-primary px-3.5 text-sm font-medium text-on-primary">Abrir o radar</Link>
              <Button variant="outline" onClick={() => setNewOpen(true)}>Criar do zero</Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex rounded-[var(--radius-control)] border border-line p-0.5" role="group" aria-label="Visualização">
              {([["lista", List, "Lista"], ["quadro", Columns3, "Quadro"]] as const).map(([v, Icon, label]) => (
                <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={cn("flex h-8 items-center gap-1.5 rounded-[3px] px-2.5 text-sm", view === v ? "bg-surface-2 text-fg" : "text-muted hover:text-fg")}>
                  <Icon className="size-4" /> {label}
                </button>
              ))}
            </div>
            {archived > 0 && (
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} className="size-4 accent-[var(--primary)]" />
                Mostrar arquivadas ({archived})
              </label>
            )}
          </div>

          {view === "lista" ? (
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface">
              {visible.map((o) => (
                <li key={o.id}>
                  <Link to={`/ofertas/${o.id}`} viewTransition className="grid gap-3 p-4 hover:bg-surface-2/60 md:grid-cols-[minmax(0,1fr)_minmax(280px,420px)] md:items-center md:gap-8">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-display text-lg font-bold" style={offerVt(o.id)}>{o.nome}</p>
                        {o.archived_at && <Badge>arquivada</Badge>}
                      </div>
                      <OfferMeta o={o} />
                    </div>
                    <div>
                      <p className="mb-2 text-sm">{phaseLabel(o.fase)}</p>
                      <PhaseRail fase={o.fase} compact />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="scroll-thin -mx-4 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0">
              <div className="grid min-w-[940px] grid-cols-7 gap-px overflow-hidden rounded-[var(--radius-panel)] border border-line bg-line">
                {PHASES.map((p) => {
                  const col = visible.filter((o) => o.fase === p.id);
                  return (
                    <section key={p.id} className="flex min-h-72 flex-col bg-bg" aria-label={p.label}>
                      <header className="flex items-baseline justify-between border-b border-line bg-surface px-3 py-2.5">
                        <p className="text-sm font-medium">{p.label}</p>
                        <span className="font-mono text-xs text-muted">{col.length}</span>
                      </header>
                      <div className="space-y-2 p-2">
                        {col.map((o) => (
                          <Link key={o.id} to={`/ofertas/${o.id}`} viewTransition className="block rounded-[var(--radius-control)] border border-line bg-surface p-3 hover:border-line-strong">
                            <p className="line-clamp-2 text-sm font-medium" style={offerVt(o.id)}>{o.nome}</p>
                            <div className="mt-2"><OfferMeta o={o} /></div>
                          </Link>
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      <NewOfferModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  );
}
