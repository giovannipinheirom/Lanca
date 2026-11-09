import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { backend } from "../../lib/backend";
import { phaseLabel, PHASES } from "../../lib/offerMethod";
import type { Offer } from "../../lib/types";
import { offerVt } from "../../lib/viewTransition";
import { Card } from "../ui";
import { PhaseRail } from "./PhaseRail";

// Minhas ofertas por fase no Início (seção 5)
export function OffersGlance() {
  const [offers, setOffers] = useState<Offer[] | null>(null);
  useEffect(() => { backend.listOffers().then((o) => setOffers(o.filter((x) => !x.archived_at))).catch(() => setOffers([])); }, []);

  return (
    <section aria-labelledby="ofertas">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h2 id="ofertas" className="font-display text-2xl font-bold">Ofertas</h2>
        <Link to="/ofertas" className="text-sm text-primary-ink underline-offset-4 hover:underline">Ver todas</Link>
      </div>
      {offers === null ? (
        <div className="h-28 animate-pulse rounded-[var(--radius-panel)] bg-surface-2" aria-hidden="true" />
      ) : offers.length === 0 ? (
        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <p className="max-w-lg text-sm text-muted">
            Nenhuma oferta em andamento. Comece por uma que já escala no radar ou crie uma do zero: as ferramentas passam a trabalhar para ela.
          </p>
          <Link to="/ofertas" className="press inline-flex h-9 items-center rounded-[var(--radius-control)] bg-primary px-3.5 text-sm font-medium text-on-primary">Começar uma oferta</Link>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-4 gap-px border-b border-line bg-line sm:grid-cols-7">
            {PHASES.map((p) => {
              const n = offers.filter((o) => o.fase === p.id).length;
              return (
                <div key={p.id} className="bg-surface px-3 py-2.5">
                  <p className="truncate text-xs text-muted">{p.label}</p>
                  <p className={n ? "font-mono text-lg tabular" : "font-mono text-lg text-muted/60 tabular"}>{n}</p>
                </div>
              );
            })}
          </div>
          <ul className="divide-y divide-line">
            {offers.slice(0, 4).map((o) => (
              <li key={o.id}>
                <Link to={`/ofertas/${o.id}`} viewTransition className="grid items-center gap-3 px-5 py-3 hover:bg-surface-2/60 sm:grid-cols-[minmax(0,1fr)_240px]">
                  <span className="min-w-0">
                    <span className="block truncate font-medium" style={offerVt(o.id)}>{o.nome}</span>
                    <span className="block text-sm text-muted">{phaseLabel(o.fase)}</span>
                  </span>
                  <PhaseRail fase={o.fase} compact />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
