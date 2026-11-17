import { Link } from "react-router-dom";
import type { NicheTrend } from "../../lib/radarInsights";
import { cn } from "../../lib/utils";
import { radarOfferHref } from "../../state/useRadarData";
import { MiniSpark } from "./MiniSpark";

// Visão por nicho (16/11/2026): quais assuntos estão ganhando anúncios no total, leitura a leitura.
export function NicheView({ niches, onPick, mine = [] }: { niches: NicheTrend[]; onPick: (nicho: string) => void; mine?: string[] }) {
  const isMine = (n: string) => mine.some((m) => m.toLowerCase() === n.toLowerCase());
  return (
    <div className="overflow-x-auto rounded-[var(--radius-panel)] bg-surface scroll-thin">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-line text-left text-muted">
          <tr>{["Nicho", "Tendência", "Anúncios", "Na leitura", "Ofertas", "Subindo", "Destaque"].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {niches.map((n) => {
            const up = (n.delta ?? 0) > 0;
            return (
              <tr key={n.nicho} className="hover:bg-fill/40">
                <td className="px-4 py-3"><button onClick={() => onPick(n.nicho)} className="font-medium hover:text-primary-ink hover:underline">{n.nicho}</button>{isMine(n.nicho) && <span className="ml-2 rounded-full bg-primary/12 px-2 py-px text-xs text-primary-ink">seu</span>}</td>
                <td className="px-4 py-3"><MiniSpark points={n.totals} hot={up} /></td>
                <td className="px-4 py-3 font-mono tabular">{n.last.toLocaleString("pt-BR")}</td>
                <td className={cn("px-4 py-3 font-mono tabular", up ? "text-primary-ink" : (n.delta ?? 0) < 0 ? "text-danger" : "text-muted")}>
                  {n.delta == null ? "—" : `${n.delta > 0 ? "+" : ""}${n.delta}${n.pct != null ? ` (${n.pct > 0 ? "+" : ""}${Math.round(n.pct)}%)` : ""}`}
                </td>
                <td className="px-4 py-3 font-mono tabular">{n.offers}</td>
                <td className="px-4 py-3 font-mono tabular">{n.rising}</td>
                <td className="max-w-56 truncate px-4 py-3">{n.top ? <Link to={radarOfferHref(n.top.offer_key)} className="hover:text-primary-ink hover:underline">{n.top.oferta}</Link> : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
