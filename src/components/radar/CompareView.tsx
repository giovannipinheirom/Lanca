import { Link } from "react-router-dom";
import { ArrowUpRight, Scale, X } from "lucide-react";
import { radarSeries, radarWhy, fmtDay, type RadarOffer, type RadarSnapshot } from "../../lib/radar";
import { offerHistory } from "../../lib/radarInsights";
import { formatMoney } from "../../lib/utils";
import { radarOfferHref } from "../../state/useRadarData";
import { Card, EmptyState } from "../ui";
import { RadarChart } from "../RadarChart";

// Comparar 2 a 4 ofertas lado a lado (16/11/2026): os mesmos números, na mesma régua, para escolher entre elas.
export function CompareView({ keys, offers, snaps, points, onRemove }: {
  keys: string[];
  offers: RadarOffer[];
  snaps: RadarSnapshot[];
  points: Map<string, (number | null)[]>;
  onRemove: (key: string) => void;
}) {
  const list = keys.map((k) => offers.find((o) => o.offer_key === k)).filter((o): o is RadarOffer => !!o);
  if (list.length < 2) {
    return <EmptyState icon={<Scale className="size-5" />} title="Escolha de 2 a 4 ofertas" text="Clique em Comparar nas ofertas do radar para vê-las lado a lado, com o histórico na mesma régua." />;
  }
  const hist = new Map(list.map((o) => [o.offer_key, offerHistory(snaps, o.offer_key)]));
  const series = radarSeries(snaps, "anuncios_ativos", list.map((o) => o.offer_key));
  const n = (v: number | null | undefined, signed = false) => (v == null ? "—" : `${signed && v > 0 ? "+" : ""}${v.toLocaleString("pt-BR")}`);
  const rows: [string, (o: RadarOffer) => React.ReactNode][] = [
    ["Leitura", (o) => radarWhy(o, points.get(o.offer_key) ?? []).verdict],
    ["Anúncios ativos", (o) => n(o.anuncios_ativos)],
    ["Na última leitura", (o) => `${n(o.variacao, true)}${o.variacao_pct != null ? ` (${o.variacao_pct > 0 ? "+" : ""}${Math.round(o.variacao_pct)}%)` : ""}`],
    ["Leituras seguidas subindo", (o) => n(hist.get(o.offer_key)!.streak)],
    ["Desde que entrou no radar", (o) => { const h = hist.get(o.offer_key)!; return `${n(h.totalDelta, true)}${h.totalPct != null ? ` (${h.totalPct > 0 ? "+" : ""}${Math.round(h.totalPct)}%)` : ""}`; }],
    ["Pico", (o) => { const p = hist.get(o.offer_key)!.peak; return p ? `${p.value} em ${fmtDay(p.data, { day: "2-digit", month: "2-digit" })}` : "—"; }],
    ["No radar desde", (o) => fmtDay(o.primeira_data, { day: "2-digit", month: "2-digit", year: "2-digit" })],
    ["Dias no ar", (o) => n(o.idade_dias)],
    ["Criativos novos (14 d)", (o) => n(o.variantes_14d)],
    ["Famílias de criativo", (o) => n(o.familias_vivas)],
    ["Preço", (o) => (o.preco == null ? "—" : formatMoney(Math.round(o.preco * 100)))],
    ["Nicho", (o) => o.nicho || "—"],
    ["Destino", (o) => (o.url_destino ? <a href={o.url_destino} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-primary-ink hover:underline">abrir <ArrowUpRight className="size-3.5" /></a> : "—")],
  ];
  return (
    <div className="space-y-4">
      <Card className="p-4 md:p-5">
        <p className="mb-2 text-sm font-medium">Anúncios ativos por mineração</p>
        <RadarChart series={series} focus={null} onFocus={() => {}} label={`Comparação de anúncios ativos de ${list.length} ofertas; os números estão na tabela.`} />
      </Card>
      <div className="overflow-x-auto rounded-[var(--radius-panel)] bg-surface scroll-thin">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-line">
            <tr>
              <th className="w-48 px-4 py-3" />
              {list.map((o) => (
                <th key={o.offer_key} className="px-4 py-3 text-left align-top font-normal">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={radarOfferHref(o.offer_key)} className="font-medium hover:text-primary-ink hover:underline">{o.oferta}</Link>
                    <button onClick={() => onRemove(o.offer_key)} aria-label={`Tirar ${o.oferta} da comparação`} className="rounded-full p-1 text-muted hover:bg-fill"><X className="size-3.5" /></button>
                  </div>
                  <p className="text-xs text-muted">{o.anunciante}</p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(([label, cell]) => (
              <tr key={label}>
                <th className="px-4 py-2.5 text-left font-normal text-muted">{label}</th>
                {list.map((o) => <td key={o.offer_key} className="px-4 py-2.5 font-mono tabular">{cell(o)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
