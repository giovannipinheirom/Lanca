import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { backend } from "../../../lib/backend";
import { useModel } from "../../../state/models";
import type { Analysis, Generation, Offer } from "../../../lib/types";
import { errorMessage } from "../../../lib/utils";
import { Badge, Button, Card, Field, Input, Spinner, Textarea } from "../../../components/ui";
import { ActionLocked, Confidence, Evidence, Section } from "./shared";
import { useAction, when } from "./method";

// Aba Análise (F4, portão G1): a IA desmonta a oferta de referência com etiquetas de evidência.
// O cliente cola o material (anúncios, página, checkout); a linha do radar já vai junto.
export function AnalysisTab({ offer, onOffer }: { offer: Offer; onOffer: (o: Offer) => void }) {
  const { allowed, cost } = useAction("analise");
  const [model] = useModel("text");
  const [list, setList] = useState<Generation[] | null>(null);
  const [material, setMaterial] = useState("");
  const [foco, setFoco] = useState("");
  const [running, setRunning] = useState(false);

  useEffect(() => {
    backend.listMyGenerations({ offerId: offer.id }).then((g) => setList(g.filter((x) => x.tool_id === ("analise" as never)))).catch(() => setList([]));
  }, [offer.id]);

  async function run() {
    setRunning(true);
    try {
      const g = await backend.analyzeOffer({ offerId: offer.id, model, material, foco });
      setList((l) => [g, ...(l ?? [])]);
      toast.success("Análise pronta.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRunning(false);
    }
  }

  const latest = list?.[0]?.content?.analise as Analysis | undefined;

  async function addHypothesis(texto: string, comoTestar: string) {
    try {
      await backend.createHypothesis({ offer_id: offer.id, angulo: "", consciencia: "", hipotese: texto, refutada_se: comoTestar });
      toast.success("Hipótese registrada na aba Criação.");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  // Avatar e dor da referência valem como ponto de partida do DNA (só onde ainda está vazio)
  async function applyToDna(a: Analysis) {
    const patch = { ...offer.dna };
    if (!patch.avatar && a.avatar.texto && a.avatar.evidencia !== "FALTA DADO") patch.avatar = a.avatar.texto;
    if (!patch.dor && a.dor.texto && a.dor.evidencia !== "FALTA DADO") patch.dor = a.dor.texto;
    try {
      onOffer(await backend.updateOffer(offer.id, { dna: patch }));
      toast.success("Avatar e dor copiados para o DNA (só onde estava vazio).");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-6">
        {list === null ? (
          <div className="flex min-h-40 items-center justify-center"><Spinner /></div>
        ) : !latest ? (
          <Card className="p-6 text-sm text-muted">
            Nenhuma análise ainda. Cole ao lado o que a oferta de referência mostra (textos dos anúncios, da página e do checkout) e peça a análise.
            Ela separa o que foi visto do que é dedução e diz se há evidência para passar no G1.
          </Card>
        ) : (
          <>
            <Card className="p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-muted">{when(list![0].created_at)}</p>
                  <h2 className="mt-1 font-display text-2xl font-bold">Desmonte da referência</h2>
                </div>
                <div className="text-right">
                  <Badge tone={latest.g1.evidencia_suficiente ? "success" : "warning"}>G1 · {latest.g1.evidencia_suficiente ? "evidência suficiente" : "falta evidência"}</Badge>
                  <div className="mt-2"><Confidence value={latest.confianca} /></div>
                </div>
              </div>
              <p className="mt-4 max-w-3xl text-base">{latest.resumo}</p>
              {latest.g1.motivo && <p className="mt-2 text-sm text-muted">{latest.g1.motivo}</p>}
            </Card>

            <div className="grid gap-px overflow-hidden rounded-[var(--radius-panel)] border border-line bg-line md:grid-cols-2">
              {([["Promessa", latest.promessa], ["Mecanismo", latest.mecanismo], ["Avatar", latest.avatar], ["Dor", latest.dor]] as const).map(([label, c]) => (
                <div key={label} className="bg-surface p-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2"><p className="text-sm text-muted">{label}</p><Evidence e={c.evidencia} /></div>
                  <p className="text-sm">{c.texto || "—"}</p>
                </div>
              ))}
              <div className="bg-surface p-4 md:col-span-2">
                <div className="mb-1.5 flex items-center justify-between gap-2"><p className="text-sm text-muted">Funil</p><Evidence e={latest.funil.evidencia} /></div>
                <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                  {([["Página", latest.funil.pagina], ["Preço", latest.funil.preco], ["Order bump", latest.funil.bump], ["Upsell", latest.funil.upsell]] as const).map(([k, v]) => (
                    <div key={k} className="flex gap-2"><dt className="w-24 shrink-0 text-muted">{k}</dt><dd>{v || "—"}</dd></div>
                  ))}
                </dl>
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => applyToDna(latest)}>Usar avatar e dor no DNA</Button>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Section title="Fatos">
                <ul className="space-y-2 text-sm">
                  {latest.fatos.map((f, i) => <li key={i} className="flex items-start justify-between gap-3"><span>{f.texto}</span><Evidence e={f.evidencia} /></li>)}
                  {!latest.fatos.length && <li className="text-muted">Nenhum fato extraído.</li>}
                </ul>
              </Section>
              <Section title="Hipóteses">
                <ul className="space-y-3 text-sm">
                  {latest.hipoteses.map((h, i) => (
                    <li key={i} className="flex items-start justify-between gap-3">
                      <span>{h.texto}{h.como_testar && <span className="block text-muted">Testar: {h.como_testar}</span>}</span>
                      <Button variant="ghost" size="sm" onClick={() => addHypothesis(h.texto, h.como_testar)} title="Registrar como hipótese da oferta"><Plus className="size-4" /></Button>
                    </li>
                  ))}
                  {!latest.hipoteses.length && <li className="text-muted">Nenhuma hipótese.</li>}
                </ul>
              </Section>
              {latest.angulos.length > 0 && (
                <Section title="Ângulos que o anunciante usa">
                  <ul className="list-inside list-disc space-y-1 text-sm">{latest.angulos.map((a, i) => <li key={i}>{a}</li>)}</ul>
                </Section>
              )}
              {(latest.lacunas.length > 0 || latest.riscos.length > 0) && (
                <Section title="O que falta e os riscos">
                  <ul className="space-y-1 text-sm">
                    {latest.lacunas.map((l, i) => <li key={`l${i}`}><span className="text-muted">Falta:</span> {l}</li>)}
                    {latest.riscos.map((r, i) => <li key={`r${i}`}><span className="text-danger">Risco:</span> {r}</li>)}
                  </ul>
                </Section>
              )}
            </div>
            {list!.length > 1 && <p className="text-sm text-muted">{list!.length - 1} {list!.length === 2 ? "análise anterior guardada" : "análises anteriores guardadas"} no histórico de gerações.</p>}
          </>
        )}
      </div>

      <Card className="h-fit p-5">
        <h3 className="font-display text-lg font-bold">{latest ? "Analisar de novo" : "Pedir a análise"}</h3>
        <p className="mt-1 text-sm text-muted">
          {offer.radar_ref ? "A linha do radar já vai junto. " : ""}Cole os textos dos anúncios, da página de vendas e do checkout. Quanto mais material, menos dedução.
        </p>
        {allowed ? (
          <div className="mt-4 space-y-4">
            <Field label="Material da oferta de referência">
              <Textarea value={material} maxLength={20000} onChange={(e) => setMaterial(e.target.value)} className="min-h-48" placeholder="Cole aqui: anúncio 1, anúncio 2, headline da página, preço, bump, upsell..." />
            </Field>
            <Field label="Atenção especial (opcional)">
              <Input value={foco} maxLength={500} onChange={(e) => setFoco(e.target.value)} placeholder="Ex.: o mecanismo e o preço" />
            </Field>
            <Button className="w-full" onClick={run} loading={running} disabled={!offer.radar_ref && material.trim().length < 40}>
              Analisar · {cost}
            </Button>
          </div>
        ) : (
          <div className="mt-4"><ActionLocked id="analise" what="A análise com IA" /></div>
        )}
      </Card>
    </div>
  );
}
