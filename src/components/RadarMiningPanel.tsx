import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Lock } from "lucide-react";
import { useApp } from "../state/appContext";
import { useRadarAccess } from "../state/useRadarAccess";
import { backend } from "../lib/backend";
import { computeRadarOffers, fmtDay, radarSeries, type RadarSnapshot, type RadarStatus } from "../lib/radar";
import { Card } from "./ui";
import { RadarChart } from "./RadarChart";

const LINES = 6;

// Gráfico de mineração no topo do Início: anúncios ativos por leitura das ofertas que mais subiram.
// Mesmo gráfico (e mesma regra de acesso) da tela do radar; a lista com os números fica lá.
export function RadarMiningPanel() {
  const access = useRadarAccess();
  const { plans } = useApp();
  const [status, setStatus] = useState<RadarStatus | null>(null);
  const [snaps, setSnaps] = useState<RadarSnapshot[] | null>(null);
  const [focus, setFocus] = useState<string | null>(null);

  useEffect(() => {
    backend.radarStatus().then(setStatus).catch(() => {});
    if (access) backend.listRadarSnapshots().then(setSnaps).catch(() => setSnaps([]));
  }, [access]);

  const series = useMemo(() => {
    if (!snaps) return null;
    const keys = computeRadarOffers(snaps)
      .filter((o) => !o.sumiu)
      .sort((a, b) => (b.variacao ?? -Infinity) - (a.variacao ?? -Infinity) || b.anuncios_ativos - a.anuncios_ativos)
      .slice(0, LINES)
      .map((o) => o.offer_key);
    return radarSeries(snaps, "anuncios_ativos", keys);
  }, [snaps]);

  const pro = plans.filter((p) => p.active && p.radar).sort((a, b) => a.price_cents - b.price_cents)[0];
  const runs = series?.dates.length ?? 0;

  return (
    <section aria-labelledby="mineracao">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <h1 id="mineracao" className="reveal-mask font-display text-3xl font-bold md:text-4xl">Mineração</h1>
          <p className="reveal-mask-2 mt-1.5 text-base text-muted">
            Anúncios ativos por leitura das ofertas que mais subiram
            {status?.last_date ? ` · última em ${fmtDay(status.last_date, { day: "numeric", month: "long" })}` : ""}
          </p>
        </div>
        {access && (
          <Link to="/radar" className="group hidden shrink-0 items-center gap-0.5 text-sm text-primary-ink hover:underline sm:inline-flex">
            Abrir o radar <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>

      <Card className="p-4 md:p-6">
        {!access ? (
          <Link to="/radar" className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-fill text-muted"><Lock className="size-5" /></span>
            <span className="max-w-sm text-sm text-muted">
              {status?.offers ? `${status.offers} ofertas na última leitura. ` : ""}O gráfico da mineração vem no plano {pro?.name ?? "com radar"}.
            </span>
          </Link>
        ) : series === null ? (
          <div className="h-[300px] animate-pulse rounded-[12px] bg-fill/60" aria-hidden="true" />
        ) : runs < 2 ? (
          <p className="flex min-h-48 items-center justify-center text-center text-sm text-muted">
            {runs === 0 ? "O gráfico aparece depois da primeira mineração." : "O gráfico aparece a partir da segunda mineração."}
          </p>
        ) : (
          <RadarChart
            series={series}
            focus={focus ?? series.lines[0]?.key ?? null}
            onFocus={setFocus}
            label={`Gráfico de anúncios ativos de ${series.lines.length} ofertas em ${runs} minerações; os números estão na tela do radar.`}
          />
        )}
      </Card>
    </section>
  );
}
