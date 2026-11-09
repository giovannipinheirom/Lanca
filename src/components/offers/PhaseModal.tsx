import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { backend } from "../../lib/backend";
import { gateAdvice, gateFor, nextPhase, phaseLabel, PHASES, type GateCheck, type OfferPhase } from "../../lib/offerMethod";
import type { Offer } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Button, Field, Modal, Select, Textarea } from "../ui";

// Passar de fase (seção 4): o app pede o checklist do portão e recomenda; quem decide é o cliente.
// Passar com item em aberto exige escrever o motivo, que fica no histórico.
export function PhaseModal({ offer, open, onClose, onMoved, initialTo }: {
  offer: Offer;
  open: boolean;
  onClose: () => void;
  onMoved: (o: Offer) => void;
  initialTo?: OfferPhase;
}) {
  const [to, setTo] = useState<OfferPhase>(initialTo ?? nextPhase(offer.fase) ?? "encerrada");
  const [checks, setChecks] = useState<GateCheck[]>([]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const gate = useMemo(() => gateFor(offer.fase, to), [offer.fase, to]);

  useEffect(() => {
    if (open) { setTo(initialTo ?? nextPhase(offer.fase) ?? "encerrada"); setNote(""); }
  }, [open, offer.fase, initialTo]);
  useEffect(() => setChecks(gate ? gate.items.map((i) => ({ ...i, ok: gate.id === "G3" ? !!offer.prelaunch?.items?.[i.id]?.ok : false })) : []), [gate, offer.prelaunch]);

  const advice = gateAdvice(checks);
  // Encerrar antes da Decisão (matar cedo) não tem portão, mas o motivo fica obrigatório no histórico
  const killing = to === "encerrada" && !gate;
  const needsNote = (!advice.pass || killing) && note.trim().length < 10;

  async function confirm() {
    setSaving(true);
    try {
      const o = await backend.moveOfferPhase(offer.id, to, gate?.id ?? null, checks, note.trim());
      toast.success(`${offer.nome} agora está em ${phaseLabel(to)}.`);
      onMoved(o);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const back = PHASES.findIndex((p) => p.id === to) < PHASES.findIndex((p) => p.id === offer.fase);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={gate ? gate.name : back ? "Voltar de fase" : "Mudar de fase"}
      wide
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={confirm} loading={saving} disabled={needsNote}>
            {advice.pass ? `Passar para ${phaseLabel(to)}` : "Passar mesmo assim"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-end gap-3">
          <p className="text-sm text-muted">De <span className="font-medium text-fg">{phaseLabel(offer.fase)}</span> para</p>
          <Select aria-label="Fase de destino" value={to} onChange={(e) => setTo(e.target.value as OfferPhase)} className="w-auto">
            {PHASES.filter((p) => p.id !== offer.fase).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </Select>
        </div>

        {gate ? (
          <div>
            <p className="font-display text-lg font-bold">{gate.question}</p>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[var(--radius-control)] border border-line">
              {checks.map((c, i) => (
                <li key={c.id}>
                  <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm hover:bg-surface-2">
                    <input
                      type="checkbox"
                      checked={c.ok}
                      onChange={(e) => setChecks(checks.map((x, j) => (j === i ? { ...x, ok: e.target.checked } : x)))}
                      className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]"
                    />
                    <span>{c.label}</span>
                  </label>
                </li>
              ))}
            </ul>
            <p className={cn("mt-3 text-sm", advice.pass ? "text-success" : "text-warning")}>{advice.text}</p>
          </div>
        ) : (
          <p className="text-sm text-muted">
            {back ? "Voltar de fase não pede portão. A mudança fica no histórico." : "Esta passagem não tem portão. A mudança fica no histórico."}
          </p>
        )}

        <Field label={killing ? "Por que encerrar agora?" : advice.pass ? "Nota (opcional)" : "Por que passar mesmo assim?"} hint={needsNote ? "Escreva ao menos uma frase: ela fica no histórico da oferta." : undefined}>
          <Textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} className="min-h-20" placeholder={advice.pass ? "O que pesou na decisão" : "Ex.: o funil ainda não foi aberto, mas o anunciante tem 58 anúncios há 30 dias"} />
        </Field>
      </div>
    </Modal>
  );
}
