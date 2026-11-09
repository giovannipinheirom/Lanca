import { useId, useMemo, useState } from "react";
import { calcOffer, parseBr, PLATFORMS, PLATFORMS_AS_OF } from "../../lib/landingCalc";
import { cn } from "../../lib/utils";

// Calculadora aberta da landing (sem login). É a promessa da headline virando número: quanto você pode pagar por
// venda antes de perder dinheiro. Mesmo cálculo do app (netPerSale); nada é enviado a lugar nenhum.

const brl = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const dec = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

function NumField({ label, value, onChange, suffix, prefix, hint }: { label: string; value: string; onChange: (v: string) => void; suffix?: string; prefix?: string; hint?: string }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block font-mono text-xs tracking-wide text-[#9b978d] uppercase">{label}</label>
      <div className="mt-1.5 flex h-11 items-center rounded-[4px] border border-[#3b3a35] bg-[#151513] px-3 focus-within:border-[#9b978d]">
        {prefix && <span className="mr-1.5 font-mono text-sm text-[#9b978d]">{prefix}</span>}
        <input
          id={id}
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-w-0 bg-transparent font-mono text-base text-[#f1efe9] tabular outline-none"
        />
        {suffix && <span className="ml-1.5 font-mono text-sm text-[#9b978d]">{suffix}</span>}
      </div>
      {hint && <p className="mt-1 text-xs text-[#8e8a80]">{hint}</p>}
    </div>
  );
}

export function OfferCalculator({ ctaHref, ctaLabel }: { ctaHref: string; ctaLabel: string }) {
  const [preco, setPreco] = useState("27,00");
  const [bump, setBump] = useState("17,00");
  const [bumpTake, setBumpTake] = useState("20");
  const [upsell, setUpsell] = useState("");
  const [upsellTake, setUpsellTake] = useState("10");
  const [plat, setPlat] = useState(PLATFORMS[0].id);
  const [pct, setPct] = useState("9,9");
  const [fixa, setFixa] = useState("2,49");
  const [imposto, setImposto] = useState("0");
  const platId = useId();

  const platform = PLATFORMS.find((p) => p.id === plat);
  const r = useMemo(() => calcOffer({
    preco: parseBr(preco),
    bump: parseBr(bump),
    bumpTake: parseBr(bumpTake) / 100,
    upsell: parseBr(upsell),
    upsellTake: parseBr(upsellTake) / 100,
    pct: platform ? platform.pct : parseBr(pct) / 100,
    fixa: platform ? platform.fixa : parseBr(fixa),
    imposto: parseBr(imposto) / 100,
  }), [preco, bump, bumpTake, upsell, upsellTake, platform, pct, fixa, imposto]);

  const ganho = r.cpaMaximo != null && r.cpaFrente != null ? r.cpaMaximo - r.cpaFrente : 0;

  return (
    <div className="grid gap-px overflow-hidden rounded-[10px] border border-[#2a2a26] bg-[#2a2a26] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form className="grid grid-cols-2 gap-x-4 gap-y-5 bg-[#0e0e0c] p-6 md:p-8" onSubmit={(e) => e.preventDefault()} aria-label="Dados da oferta">
        <div className="col-span-2">
          <NumField label="Preço do produto" prefix="R$" value={preco} onChange={setPreco} />
        </div>
        <NumField label="Order bump" prefix="R$" value={bump} onChange={setBump} hint="0 se não tiver" />
        <NumField label="Levam o bump" suffix="%" value={bumpTake} onChange={setBumpTake} hint="estimativa sua" />
        <NumField label="Upsell" prefix="R$" value={upsell} onChange={setUpsell} hint="vazio se não tiver" />
        <NumField label="Levam o upsell" suffix="%" value={upsellTake} onChange={setUpsellTake} hint="estimativa sua" />
        <div className="col-span-2 min-w-0">
          <label htmlFor={platId} className="block font-mono text-xs tracking-wide text-[#9b978d] uppercase">Plataforma de pagamento</label>
          <select
            id={platId}
            value={plat}
            onChange={(e) => setPlat(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-[4px] border border-[#3b3a35] bg-[#151513] px-3 text-base text-[#f1efe9]"
          >
            {PLATFORMS.map((p) => (
              <option key={p.id} value={p.id}>{p.name} · {(p.pct * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% + {brl(p.fixa)}</option>
            ))}
            <option value="outra">Outra (digitar a taxa)</option>
          </select>
          <p className="mt-1 text-xs text-[#8e8a80]">Taxas de {PLATFORMS_AS_OF}, de levantamentos públicos. Confira na sua plataforma.</p>
        </div>
        {!platform && (
          <>
            <NumField label="Taxa" suffix="%" value={pct} onChange={setPct} />
            <NumField label="Taxa fixa por venda" prefix="R$" value={fixa} onChange={setFixa} />
          </>
        )}
        <NumField label="Imposto" suffix="%" value={imposto} onChange={setImposto} hint="sobre o faturamento" />
      </form>

      <div className="flex flex-col bg-[#151513] p-6 md:p-8" aria-live="polite">
        <p className="font-mono text-xs tracking-wide text-[#9b978d] uppercase">CPA máximo · o empate</p>
        <p className={cn("mt-2 font-mono text-5xl tabular md:text-6xl", r.cpaMaximo == null ? "text-[#9b978d]" : "text-[#f1efe9]")}>{brl(r.cpaMaximo)}</p>
        <p className="mt-3 max-w-md text-base text-[#9b978d]">
          {r.cpaMaximo == null
            ? "Com esse preço, as taxas comem a venda inteira. Não há CPA que pague a conta."
            : <>Se cada venda custar mais que isso em anúncio, você perde dinheiro em cada uma. É o número para olhar no Gerenciador, não o ROAS.</>}
        </p>

        <dl className="mt-8 grid grid-cols-2 gap-px border-y border-[#2a2a26] bg-[#2a2a26]">
          {[
            ["ROAS de empate", dec(r.roasEmpate)],
            ["Faturamento por comprador", brl(r.ticket)],
            ["Só com o produto", brl(r.cpaFrente)],
            ["Taxas e imposto", brl(r.cpaMaximo == null ? null : r.custos)],
          ].map(([k, v]) => (
            <div key={k} className="bg-[#151513] py-3 pr-3">
              <dt className="font-mono text-xs tracking-wide text-[#9b978d] uppercase">{k}</dt>
              <dd className="mt-1 font-mono text-lg tabular">{v}</dd>
            </div>
          ))}
        </dl>
        {ganho > 0.004 && (
          <p className="mt-4 text-sm text-[#f1efe9]">
            Bump e upsell aumentam em <span className="font-mono text-primary-ink tabular">{brl(ganho)}</span> o quanto você pode pagar por venda.
          </p>
        )}

        <div className="mt-auto pt-8">
          <a href={ctaHref} className="press inline-flex h-12 items-center justify-center rounded-[4px] bg-primary px-6 text-base font-medium text-on-primary hover:brightness-[1.06]">
            {ctaLabel}
          </a>
          <p className="mt-3 text-xs text-[#8e8a80]">Dentro do Lança, o mesmo cálculo roda com as suas vendas reais e decide continuar, matar ou escalar.</p>
        </div>
      </div>
    </div>
  );
}
