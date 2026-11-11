import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import { useApp } from "../state/appContext";
import { useRadarAccess } from "../state/useRadarAccess";
import { backend } from "../lib/backend";
import { fmtDay, type RadarOffer, type RadarStatus } from "../lib/radar";
import { Card } from "./ui";

// Radar resumido no Início (seção 5): as três que mais subiram, ou o convite para um plano com radar
export function RadarGlance() {
  const access = useRadarAccess();
  const { plans } = useApp();
  const [status, setStatus] = useState<RadarStatus | null>(null);
  const [top, setTop] = useState<RadarOffer[] | null>(null);

  useEffect(() => {
    backend.radarStatus().then(setStatus).catch(() => {});
    if (access) {
      backend.listRadarOffers()
        .then((o) => setTop(o.filter((x) => !x.sumiu && (x.variacao ?? 0) > 0).sort((a, b) => (b.variacao ?? 0) - (a.variacao ?? 0)).slice(0, 3)))
        .catch(() => setTop([]));
    }
  }, [access]);

  const pro = plans.filter((p) => p.active && p.radar).sort((a, b) => a.price_cents - b.price_cents)[0];

  return (
    <Card className="overflow-hidden">
      <div className="flex items-baseline justify-between gap-2 border-b border-line px-5 py-3.5">
        <p className="font-display text-lg font-bold">Radar</p>
        <p className="font-mono text-xs text-muted">{status?.last_date ? fmtDay(status.last_date, { day: "2-digit", month: "short" }) : "sem leitura"}</p>
      </div>
      {!access ? (
        <Link to="/radar" className="flex items-start gap-3 px-5 py-4 text-sm hover:bg-surface-2">
          <Lock className="mt-0.5 size-4 shrink-0 text-muted" />
          <span className="text-muted">
            {status?.offers ? `${status.offers} ofertas na última leitura. ` : ""}O radar inteiro vem no plano {pro?.name ?? "com radar"}.
          </span>
        </Link>
      ) : top === null ? (
        <p className="px-5 py-4 text-sm text-muted">Carregando…</p>
      ) : top.length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted">Nenhuma oferta subiu desde a mineração anterior.</p>
      ) : (
        <ul className="divide-y divide-line">
          {top.map((o) => (
            <li key={o.offer_key} className="flex items-baseline justify-between gap-3 px-5 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{o.oferta}</span>
                <span className="block truncate text-sm text-muted">{o.nicho || o.anunciante}</span>
              </span>
              <span className="font-mono text-sm text-primary-ink tabular">+{o.variacao}</span>
            </li>
          ))}
        </ul>
      )}
      {access && (
        <Link to="/radar" className="block border-t border-line px-5 py-2.5 text-sm text-primary-ink hover:bg-surface-2">Abrir o radar</Link>
      )}
    </Card>
  );
}
