import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Crosshair, X } from "lucide-react";
import { backend } from "../../lib/backend";
import { AWARENESS } from "../../lib/offerMethod";
import type { Hypothesis, Offer } from "../../lib/types";
import { errorMessage } from "../../lib/utils";
import { setActiveOffer, useActiveOffer } from "../../state/activeOffer";
import { Button, Field, Input, Select } from "../ui";

// Ferramenta aberta de dentro de uma oferta (?oferta=<id>): o servidor recebe o DNA dela no prompt, a geração fica
// ligada à oferta e cada criativo declara a hipótese que está testando (seção 4). Sem o parâmetro, a ferramenta
// funciona solta, como sempre.
export function OfferToolBanner() {
  const [params, setParams] = useSearchParams();
  const offerId = params.get("oferta");
  const active = useActiveOffer();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [hyps, setHyps] = useState<Hypothesis[]>([]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ angulo: "", consciencia: "", hipotese: "", refutada_se: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!offerId) { setActiveOffer(null); setOffer(null); return; }
    let alive = true;
    Promise.all([backend.getOffer(offerId), backend.listHypotheses(offerId).catch(() => [])]).then(([o, h]) => {
      if (!alive) return;
      setOffer(o);
      setHyps(h.filter((x) => x.status === "aberta"));
      setActiveOffer(o ? { id: o.id, nome: o.nome, hypothesisId: null, hypothesisText: null } : null);
      if (!o) toast.error("Oferta não encontrada. A ferramenta segue sem oferta.");
    }).catch(() => setActiveOffer(null));
    return () => { alive = false; };
  }, [offerId]);
  // Saiu da ferramenta: nada fica ligado à oferta por engano
  useEffect(() => () => setActiveOffer(null), []);

  if (!offerId || !offer || !active) return null;

  const pickHypothesis = (id: string) => {
    const h = hyps.find((x) => x.id === id);
    setActiveOffer({ ...active, hypothesisId: h?.id ?? null, hypothesisText: h?.hipotese ?? null });
  };

  async function saveHypothesis() {
    if (!draft.hipotese.trim()) return;
    setSaving(true);
    try {
      const h = await backend.createHypothesis({ offer_id: offer!.id, ...draft });
      setHyps((x) => [h, ...x]);
      setActiveOffer({ ...active!, hypothesisId: h.id, hypothesisText: h.hipotese });
      setEditing(false);
      setDraft({ angulo: "", consciencia: "", hipotese: "", refutada_se: "" });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const leave = () => {
    params.delete("oferta");
    setParams(params, { replace: true });
  };

  return (
    <div className="mb-6 overflow-hidden rounded-[var(--radius-panel)] border border-primary/40 bg-surface">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <Crosshair className="size-4 text-primary-ink" />
        <p className="text-sm">
          Criando para <Link to={`/ofertas/${offer.id}`} className="font-medium underline-offset-4 hover:underline">{offer.nome}</Link>
          <span className="text-muted"> · o DNA da oferta vai junto para a IA e a geração fica na aba Criação</span>
        </p>
        <button onClick={leave} className="ml-auto flex items-center gap-1 text-sm text-muted hover:text-fg" title="Usar a ferramenta sem oferta">
          <X className="size-4" /> Sair da oferta
        </button>
      </div>
      <div className="flex flex-wrap items-end gap-3 px-4 py-3">
        {!editing ? (
          <>
            <Field label="Hipótese deste criativo" className="min-w-64 flex-1">
              <Select value={active.hypothesisId ?? ""} onChange={(e) => pickHypothesis(e.target.value)}>
                <option value="">Sem hipótese declarada</option>
                {hyps.map((h) => <option key={h.id} value={h.id}>{h.angulo ? `[${h.angulo}] ` : ""}{h.hipotese.slice(0, 90)}</option>)}
              </Select>
            </Field>
            <Button variant="outline" onClick={() => setEditing(true)}>Nova hipótese</Button>
          </>
        ) : (
          <div className="grid w-full gap-3 md:grid-cols-[1fr_1fr_2fr]">
            <Field label="Ângulo"><Input value={draft.angulo} maxLength={300} onChange={(e) => setDraft({ ...draft, angulo: e.target.value })} placeholder="Ex.: medo de errar com o filho" /></Field>
            <Field label="Consciência">
              <Select value={draft.consciencia} onChange={(e) => setDraft({ ...draft, consciencia: e.target.value })}>
                <option value="">Escolher</option>
                {AWARENESS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
              </Select>
            </Field>
            <Field label="Hipótese"><Input value={draft.hipotese} maxLength={1000} onChange={(e) => setDraft({ ...draft, hipotese: e.target.value })} placeholder="Ex.: o gancho de medo dá CTR acima de 1,5%" /></Field>
            <Field label="Refutada se" className="md:col-span-2"><Input value={draft.refutada_se} maxLength={500} onChange={(e) => setDraft({ ...draft, refutada_se: e.target.value })} placeholder="Ex.: CTR abaixo de 0,8% com R$ 30 gastos" /></Field>
            <div className="flex items-end justify-end gap-2">
              <Button variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
              <Button onClick={saveHypothesis} loading={saving} disabled={!draft.hipotese.trim()}>Usar esta hipótese</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
