import { useApp } from "../../state/appContext";
import { useCostAssumptions } from "../../state/costs";
import { API_COST_USD, apiCostBRL, creditsLabel, marginRows, netRevenueBRL, worstRow, type MarginRow } from "../../lib/offers";
import type { ToolId } from "../../lib/types";
import { cn, formatMoney } from "../../lib/utils";
import { Card, Input } from "../../components/ui";

const reais = (v: number) => formatMoney(Math.round(v * 100));
const usd = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;
const tone = (r: MarginRow) => (r.profit < 0 ? "text-danger" : r.margin < 0.3 ? "text-warning" : "text-success");

// Tabela "com X créditos dá para gerar..." e a margem no pior caso (cliente gasta tudo numa ferramenta)
export function MarginTable({ credits, priceCents, only, title }: { credits: number; priceCents: number; only?: ToolId[]; title?: string }) {
  const { tools } = useApp();
  const [a] = useCostAssumptions();
  if (credits <= 0 || priceCents <= 0) {
    return <p className="rounded-xl border border-line p-3 text-xs text-muted">Defina o preço e os créditos para ver quanto dá para gerar e a margem.</p>;
  }
  const rows = marginRows(credits, priceCents, tools, a, only);
  const worst = worstRow(rows);
  const net = netRevenueBRL(priceCents, a);

  return (
    <div className="rounded-xl border border-line">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-3 py-2">
        <p className="text-sm font-medium">{title ?? `Com ${creditsLabel(credits)} por ${formatMoney(priceCents)}`}</p>
        <p className="text-xs text-muted">Recebemos {reais(net)} por venda (taxa de {a.feePct.toLocaleString("pt-BR")}% + {reais(a.feeFixed)})</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[480px] text-xs">
          <thead>
            <tr className="text-left text-[10px] tracking-wider text-muted uppercase">
              <th className="px-3 py-2 font-semibold">Se usar tudo em</th>
              <th className="px-3 py-2 font-semibold">Dá para gerar</th>
              <th className="px-3 py-2 font-semibold">Custo de API</th>
              <th className="px-3 py-2 font-semibold">Lucro</th>
              <th className="px-3 py-2 font-semibold">Margem</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.tool.id}-${r.kind}`} className="border-t border-line">
                <td className="px-3 py-1.5">{r.tool.name}{r.kind === "extra" && <span className="text-muted"> (extra)</span>}</td>
                <td className="px-3 py-1.5">{r.uses === null ? "ilimitado (custa 0 crédito)" : `${r.uses.toLocaleString("pt-BR")} ${r.label}`}</td>
                <td className="px-3 py-1.5">{Number.isFinite(r.apiCost) ? reais(r.apiCost) : "sem limite"}</td>
                <td className={cn("px-3 py-1.5 font-medium", tone(r))}>{Number.isFinite(r.profit) ? reais(r.profit) : "prejuízo sem limite"}</td>
                <td className={cn("px-3 py-1.5 font-medium", tone(r))}>{Number.isFinite(r.margin) ? pct(r.margin) : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {worst && rows.length > 1 && (
        <p className={cn("border-t border-line px-3 py-2 text-xs", tone(worst))}>
          Pior caso: tudo em {worst.tool.name}{worst.kind === "extra" ? " (extra)" : ""}, {Number.isFinite(worst.margin) ? `margem de ${pct(worst.margin)}` : "prejuízo sem limite"}.
          {worst.profit < 0 && " Aumente os créditos por uso dessa ferramenta ou reduza os créditos desta oferta."}
        </p>
      )}
    </div>
  );
}

// Premissas (dólar e taxa) + custo de API por uso de cada ferramenta
export function CostOverview() {
  const { tools } = useApp();
  const [a, setA] = useCostAssumptions();
  const live = tools.filter((t) => t.enabled && !t.coming_soon);
  const num = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);

  return (
    <Card className="mb-6 p-5">
      <p className="font-display font-semibold">Custo de API por ferramenta</p>
      <p className="mt-1 text-xs text-muted">
        Preço oficial do Google no modelo padrão de cada ferramenta. As margens de Planos, Recargas e da compra avulsa usam estes valores e as premissas abaixo (guardadas neste navegador).
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="text-xs">Dólar (R$)<Input inputMode="decimal" className="mt-1" value={String(a.dollar)} onChange={(e) => setA({ dollar: num(e.target.value) })} /></label>
        <label className="text-xs">Taxa da plataforma (%)<Input inputMode="decimal" className="mt-1" value={String(a.feePct)} onChange={(e) => setA({ feePct: num(e.target.value) })} /></label>
        <label className="text-xs">Taxa fixa por venda (R$)<Input inputMode="decimal" className="mt-1" value={String(a.feeFixed)} onChange={(e) => setA({ feeFixed: num(e.target.value) })} /></label>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-xs">
          <thead>
            <tr className="text-left text-[10px] tracking-wider text-muted uppercase">
              <th className="px-2 py-2 font-semibold">Ferramenta</th>
              <th className="px-2 py-2 font-semibold">Cada uso</th>
              <th className="px-2 py-2 font-semibold">Custo de API</th>
              <th className="px-2 py-2 font-semibold">Créditos cobrados</th>
              <th className="px-2 py-2 font-semibold">Modelo</th>
            </tr>
          </thead>
          <tbody>
            {live.flatMap((t) => {
              const c = API_COST_USD[t.id];
              const rows = [
                <tr key={t.id} className="border-t border-line">
                  <td className="px-2 py-1.5 font-medium">{t.name}</td>
                  <td className="px-2 py-1.5">1 {c.unit[0]}</td>
                  <td className="px-2 py-1.5">{reais(apiCostBRL(t.id, "use", a))} <span className="text-muted">({usd(c.use)})</span></td>
                  <td className="px-2 py-1.5">{creditsLabel(t.credit_cost)}</td>
                  <td className="px-2 py-1.5 text-muted">{c.note}</td>
                </tr>,
              ];
              if (c.extra !== undefined) {
                rows.push(
                  <tr key={`${t.id}-x`}>
                    <td className="px-2 py-1.5 text-muted">{t.name} (extra)</td>
                    <td className="px-2 py-1.5">1 {c.extraUnit![0]}</td>
                    <td className="px-2 py-1.5">{reais(apiCostBRL(t.id, "extra", a))} <span className="text-muted">({usd(c.extra)})</span></td>
                    <td className="px-2 py-1.5">{creditsLabel(t.extra_credit_cost)}</td>
                    <td className="px-2 py-1.5" />
                  </tr>,
                );
              }
              return rows;
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
