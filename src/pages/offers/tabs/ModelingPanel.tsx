import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Check, Plus, X } from "lucide-react";
import { backend } from "../../../lib/backend";
import { useModel } from "../../../state/models";
import type { OfferDna, OfferEconomics } from "../../../lib/offerMethod";
import type { Generation, Offer, OfferBuild } from "../../../lib/types";
import { cn, errorMessage } from "../../../lib/utils";
import { Badge, Button, Card, Input } from "../../../components/ui";
import { ActionLocked, Confidence } from "./shared";
import { brl, useAction, when } from "./method";

const GATE_LABEL: Record<string, string> = {
  promessa: "Promessa específica", mecanismo: "Mecanismo forte", avatar: "Avatar definido", prova: "Nada sem prova", compliance: "Sem risco de compliance",
};

// Modelagem com IA (F4, portão G2): monta a oferta própria e passa pelo Offer Gate.
// "Aplicar" leva a proposta para o formulário do DNA, que o cliente revisa e salva.
export function ModelingPanel({ offer, onApply }: {
  offer: Offer;
  onApply: (dna: Partial<OfferDna>, economics: Partial<OfferEconomics>) => void;
}) {
  const { allowed, cost } = useAction("modelagem");
  const [model] = useModel("text");
  const [latest, setLatest] = useState<Generation | null>(null);
  const [instrucoes, setInstrucoes] = useState("");
  const [running, setRunning] = useState(false);

  useEffect(() => {
    backend.listMyGenerations({ offerId: offer.id }).then((g) => setLatest(g.find((x) => x.tool_id === ("modelagem" as never)) ?? null)).catch(() => {});
  }, [offer.id]);

  async function run() {
    setRunning(true);
    try {
      setLatest(await backend.buildOffer({ offerId: offer.id, model, instrucoes }));
      toast.success("Proposta pronta. Revise o Offer Gate antes de aplicar.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRunning(false);
    }
  }

  const m = latest?.content?.modelagem as OfferBuild | undefined;
  const passed = m ? m.offer_gate.filter((g) => g.ok).length : 0;

  function apply() {
    if (!m) return;
    const dna: Partial<OfferDna> = {};
    for (const k of ["produto", "promessa", "mecanismo", "avatar", "dor", "desejo"] as const) if (m[k]) dna[k] = m[k];
    if (m.angulos[0]) dna.angulo = m.angulos[0].titulo;
    const economics: Partial<OfferEconomics> = {};
    if (m.preco_sugerido) economics.preco = m.preco_sugerido;
    if (m.bump.preco_sugerido) economics.bump = m.bump.preco_sugerido;
    if (m.upsell.preco_sugerido) economics.upsell = m.upsell.preco_sugerido;
    onApply(dna, economics);
    toast.success("Proposta levada para o formulário. Revise e salve a ficha.");
  }

  async function addAngle(titulo: string, gancho: string, consciencia: string) {
    try {
      await backend.createHypothesis({ offer_id: offer.id, angulo: titulo, consciencia, hipotese: gancho || titulo, refutada_se: "" });
      toast.success("Ângulo registrado como hipótese na aba Criação.");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <Card className="mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="font-display text-xl font-bold">Modelar com IA</h2>
          <p className="text-sm text-muted">Promessa, mecanismo, bônus, bump, upsell, preço e ângulos, a partir do DNA e da última análise. Passa pelo Offer Gate (G2).</p>
        </div>
        {allowed ? (
          <div className="flex w-full flex-wrap gap-2 md:w-auto">
            <Input value={instrucoes} maxLength={1000} onChange={(e) => setInstrucoes(e.target.value)} placeholder="Pedido (opcional): ex. preço até R$ 19" className="min-w-56 flex-1" />
            <Button onClick={run} loading={running}>{m ? "Modelar de novo" : "Modelar"} · {cost}</Button>
          </div>
        ) : (
          <div className="w-full md:w-auto"><ActionLocked id="modelagem" what="A modelagem com IA" /></div>
        )}
      </div>

      {m && (
        <div className="grid gap-px bg-line lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-4 bg-surface p-5">
            <p className="font-mono text-xs text-muted">{when(latest!.created_at)}</p>
            <dl className="space-y-3 text-sm">
              {([["Promessa", m.promessa], ["Mecanismo", m.mecanismo], ["Avatar", m.avatar], ["Produto", m.produto]] as const).map(([k, v]) => v && (
                <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-0.5">{v}</dd></div>
              ))}
            </dl>
            <div className="grid gap-3 text-sm sm:grid-cols-3">
              <div><p className="text-muted">Preço</p><p className="font-mono tabular">{brl(m.preco_sugerido)}</p></div>
              <div><p className="text-muted">Order bump</p><p>{m.bump.oferta || "—"}</p><p className="font-mono tabular">{brl(m.bump.preco_sugerido)}</p></div>
              <div><p className="text-muted">Upsell</p><p>{m.upsell.oferta || "—"}</p><p className="font-mono tabular">{brl(m.upsell.preco_sugerido)}</p></div>
            </div>
            {m.bonus.length > 0 && (
              <div className="text-sm"><p className="text-muted">Bônus</p><ul className="mt-1 list-inside list-disc">{m.bonus.map((b, i) => <li key={i}><span className="font-medium">{b.nome}</span>{b.entrega && ` · ${b.entrega}`}</li>)}</ul></div>
            )}
            {m.angulos.length > 0 && (
              <div className="text-sm">
                <p className="text-muted">Ângulos</p>
                <ul className="mt-1 divide-y divide-line rounded-[var(--radius-control)] border border-line">
                  {m.angulos.map((a, i) => (
                    <li key={i} className="flex items-start justify-between gap-3 px-3 py-2">
                      <span><span className="font-medium">{a.titulo}</span>{a.gancho && <span className="block text-muted">{a.gancho}</span>}</span>
                      <Button variant="ghost" size="sm" onClick={() => addAngle(a.titulo, a.gancho, a.consciencia)} title="Registrar como hipótese"><Plus className="size-4" /></Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {m.inserir.length > 0 && (
              <div className="text-sm"><p className="text-muted">Provas a juntar</p><ul className="mt-1 space-y-0.5">{m.inserir.map((x, i) => <li key={i} className="font-mono text-xs">{x}</li>)}</ul></div>
            )}
            <Button variant="outline" onClick={apply}>Aplicar ao DNA e à economia</Button>
          </div>
          <div className="bg-surface p-5">
            <div className="flex items-baseline justify-between">
              <p className="font-medium">Offer Gate · G2</p>
              <Badge tone={passed === m.offer_gate.length ? "success" : "warning"}>{passed}/{m.offer_gate.length}</Badge>
            </div>
            <ul className="mt-3 space-y-3 text-sm">
              {m.offer_gate.map((g) => (
                <li key={g.criterio} className="flex items-start gap-2">
                  {g.ok ? <Check className="mt-0.5 size-4 shrink-0 text-success" /> : <X className="mt-0.5 size-4 shrink-0 text-danger" />}
                  <span className={cn(!g.ok && "text-fg")}>
                    <span className="font-medium">{GATE_LABEL[g.criterio] ?? g.criterio}</span>
                    {g.motivo && <span className="block text-muted">{g.motivo}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-4"><Confidence value={m.confianca} /></div>
          </div>
        </div>
      )}
    </Card>
  );
}
