import { useEffect, useState } from "react";
import { toast } from "sonner";
import { backend } from "../../../lib/backend";
import { useModel } from "../../../state/models";
import type { DecisionKind, Experiment, Offer, OfferDecision } from "../../../lib/types";
import { errorMessage } from "../../../lib/utils";
import { Button, Card, Field, Input, Select, Spinner, Textarea } from "../../../components/ui";
import { ActionLocked, Confidence, DecisionBadge } from "./shared";
import { DECISION_LABEL, useAction, when } from "./method";
import { trackEvent } from "../../../lib/track";

// Aba Decisões (F5, portão G4): o consultor responde DECISÃO / MOTIVO / AÇÃO / CONFIANÇA e "por que NÃO escalar?",
// em cima dos números calculados em código. Sem dados suficientes, responde "coletar mais dados" sem gastar crédito.
// O cliente também pode registrar a própria decisão.
export function DecisionsTab({ offer, onMoveDecision }: { offer: Offer; onMoveDecision: () => void }) {
  const { allowed, cost } = useAction("consultor");
  const [model] = useModel("text");
  const [exps, setExps] = useState<Experiment[]>([]);
  const [expId, setExpId] = useState("");
  const [list, setList] = useState<OfferDecision[] | null>(null);
  const [running, setRunning] = useState(false);
  const [mine, setMine] = useState({ decisao: "continuar" as DecisionKind, motivo: "", acao: "", confianca: "60", por_que_nao: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    backend.listExperiments(offer.id).then((e) => { setExps(e); setExpId(e[0]?.id ?? ""); }).catch(() => {});
    backend.listDecisions(offer.id).then(setList).catch(() => setList([]));
  }, [offer.id]);

  async function consult() {
    setRunning(true);
    try {
      const { decision } = await backend.advise({ offerId: offer.id, experimentId: expId, model });
      trackEvent("decision_generated", { offer_id: offer.id, decisao: decision?.decisao ?? null });
      setList((l) => [decision, ...(l ?? [])]);
      toast.success(decision.decisao === "coletar_dados" ? "Ainda faltam dados: nenhum crédito foi gasto." : "O consultor respondeu.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRunning(false);
    }
  }

  async function saveMine() {
    setSaving(true);
    try {
      const d = await backend.createDecision({ offer_id: offer.id, experiment_id: expId || null, ...mine, confianca: Number(mine.confianca) || 0 });
      setList((l) => [d, ...(l ?? [])]);
      setMine({ ...mine, motivo: "", acao: "", por_que_nao: "" });
      toast.success("Decisão registrada.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const expName = (id: string | null) => exps.find((e) => e.id === id)?.nome;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-4">
        {list === null ? (
          <div className="flex min-h-40 items-center justify-center"><Spinner /></div>
        ) : list.length === 0 ? (
          <Card className="p-6 text-sm text-muted">Nenhuma decisão ainda. Suba os relatórios na aba Resultados e consulte o consultor, ou registre a sua.</Card>
        ) : (
          list.map((d) => (
            <Card key={d.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3.5">
                <DecisionBadge d={d.decisao} />
                <span className="text-sm text-muted">{d.origem === "consultor" ? "Consultor" : "Sua decisão"}{expName(d.experiment_id) ? ` · ${expName(d.experiment_id)}` : ""}</span>
                <span className="ml-auto font-mono text-xs text-muted">{when(d.created_at)}</span>
              </div>
              <div className="grid gap-px bg-line md:grid-cols-[minmax(0,1fr)_240px]">
                <div className="space-y-3 bg-surface p-5 text-sm">
                  <div><p className="text-muted">Motivo</p><p className="mt-0.5 whitespace-pre-line">{d.motivo || "—"}</p></div>
                  {d.acao && <div><p className="text-muted">Ação</p><p className="mt-0.5 whitespace-pre-line">{d.acao}</p></div>}
                  {d.por_que_nao && <div><p className="text-muted">Por que NÃO escalar?</p><p className="mt-0.5 whitespace-pre-line">{d.por_que_nao}</p></div>}
                  {d.hipoteses.length > 0 && (
                    <div><p className="text-muted">Hipóteses</p><ul className="mt-0.5 space-y-1">{d.hipoteses.map((h, i) => <li key={i}>{h.texto}{h.como_testar && <span className="text-muted"> · testar: {h.como_testar}</span>}</li>)}</ul></div>
                  )}
                </div>
                <div className="space-y-3 bg-surface p-5">
                  <div><p className="mb-1 text-sm text-muted">Confiança</p><Confidence value={d.confianca} /></div>
                  {d.fatos.length > 0 && (
                    <div><p className="mb-1 text-sm text-muted">Fatos</p><ul className="space-y-1 font-mono text-xs leading-relaxed">{d.fatos.map((f, i) => <li key={i}>{f}</li>)}</ul></div>
                  )}
                </div>
              </div>
            </Card>
          ))
        )}
      </div>

      <div className="space-y-4">
        <Card className="space-y-4 p-5">
          <h3 className="font-display text-lg font-bold">Consultor</h3>
          {exps.length === 0 ? (
            <p className="text-sm text-muted">Crie um teste e suba os relatórios na aba Resultados primeiro.</p>
          ) : (
            <>
              <Field label="Teste">
                <Select value={expId} onChange={(e) => setExpId(e.target.value)}>
                  {exps.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}
                </Select>
              </Field>
              {allowed ? (
                <Button className="w-full" onClick={consult} loading={running} disabled={!expId}>Pedir decisão · {cost}</Button>
              ) : (
                <ActionLocked id="consultor" what="O consultor" />
              )}
              <p className="text-sm text-muted">Sem dados suficientes, a resposta é "coletar mais dados" e não gasta crédito.</p>
            </>
          )}
          {offer.fase === "em_teste" && <Button variant="outline" className="w-full" onClick={onMoveDecision}>Levar a oferta para Decisão</Button>}
        </Card>

        <Card className="space-y-4 p-5">
          <h3 className="font-display text-lg font-bold">Registrar a minha decisão</h3>
          <Field label="Decisão">
            <Select value={mine.decisao} onChange={(e) => setMine({ ...mine, decisao: e.target.value as DecisionKind })}>
              {(Object.keys(DECISION_LABEL) as DecisionKind[]).map((k) => <option key={k} value={k}>{DECISION_LABEL[k]}</option>)}
            </Select>
          </Field>
          <Field label="Motivo"><Textarea value={mine.motivo} maxLength={4000} onChange={(e) => setMine({ ...mine, motivo: e.target.value })} className="min-h-20" /></Field>
          <Field label="Ação"><Input value={mine.acao} maxLength={2000} onChange={(e) => setMine({ ...mine, acao: e.target.value })} /></Field>
          <Field label="Por que NÃO escalar?"><Input value={mine.por_que_nao} maxLength={2000} onChange={(e) => setMine({ ...mine, por_que_nao: e.target.value })} /></Field>
          <Field label="Confiança (%)"><Input type="number" min={0} max={100} value={mine.confianca} onChange={(e) => setMine({ ...mine, confianca: e.target.value })} className="w-28 font-mono" /></Field>
          <Button variant="outline" className="w-full" onClick={saveMine} loading={saving} disabled={mine.motivo.trim().length < 5}>Registrar</Button>
        </Card>
      </div>
    </div>
  );
}
