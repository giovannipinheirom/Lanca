import { useState } from "react";
import { toast } from "sonner";
import { ArrowUpRight } from "lucide-react";
import { backend } from "../../../lib/backend";
import { GATE_ON_EXIT } from "../../../lib/offerMethod";
import type { Offer, OfferPrelaunch } from "../../../lib/types";
import { errorMessage } from "../../../lib/utils";
import { Badge, Button, Card, Field, Input } from "../../../components/ui";

// Aba Pré-lançamento (portão G3): o checklist fica salvo enquanto a pessoa confere cada item.
// Na passagem para "Em teste", o modal do G3 já vem com o que foi marcado aqui.
export function PrelaunchTab({ offer, onOffer, onAdvance }: { offer: Offer; onOffer: (o: Offer) => void; onAdvance: () => void }) {
  const gate = GATE_ON_EXIT.pre_lancamento!;
  const [state, setState] = useState<OfferPrelaunch>(offer.prelaunch ?? {});
  const [saving, setSaving] = useState(false);
  const items = state.items ?? {};
  const done = gate.items.filter((i) => items[i.id]?.ok).length;
  const dirty = JSON.stringify(state) !== JSON.stringify(offer.prelaunch ?? {});

  const setItem = (id: string, patch: Partial<{ ok: boolean; nota: string }>) =>
    setState((s) => ({ ...s, items: { ...(s.items ?? {}), [id]: { nota: "", ...((s.items ?? {})[id] ?? { ok: false }), ...patch } } }));

  async function save() {
    setSaving(true);
    try {
      onOffer(await backend.updateOffer(offer.id, { prelaunch: state }));
      toast.success("Checklist salvo.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const link = (u?: string) => (u && /^https:\/\//.test(u) ? u : null);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-bold">{gate.name}</h2>
            <p className="text-sm text-muted">{gate.question} Confira um por um, no celular, antes de gastar com anúncio.</p>
          </div>
          <Badge tone={done === gate.items.length ? "success" : "warning"}>{done}/{gate.items.length}</Badge>
        </div>
        <ul className="divide-y divide-line">
          {gate.items.map((i) => (
            <li key={i.id} className="grid gap-2 px-5 py-4 md:grid-cols-[minmax(0,1fr)_280px] md:items-center">
              <label className="flex cursor-pointer items-start gap-3 text-sm">
                <input type="checkbox" checked={!!items[i.id]?.ok} onChange={(e) => setItem(i.id, { ok: e.target.checked })} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" />
                <span>{i.label}</span>
              </label>
              <Input value={items[i.id]?.nota ?? ""} maxLength={300} onChange={(e) => setItem(i.id, { nota: e.target.value })} placeholder="Nota (como conferiu)" aria-label={`Nota: ${i.label}`} />
            </li>
          ))}
        </ul>
      </Card>

      <div className="space-y-4">
        <Card className="space-y-4 p-5">
          <h3 className="font-display text-lg font-bold">Links conferidos</h3>
          {(["checkout_url", "pagina_url"] as const).map((k) => (
            <Field key={k} label={k === "checkout_url" ? "Checkout" : "Página de vendas"}>
              <div className="flex gap-2">
                <Input value={state[k] ?? ""} maxLength={500} onChange={(e) => setState({ ...state, [k]: e.target.value })} placeholder="https://..." />
                {link(state[k]) && (
                  <a href={link(state[k])!} target="_blank" rel="noreferrer noopener" className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-control)] border border-line text-muted hover:text-fg" aria-label="Abrir">
                    <ArrowUpRight className="size-4" />
                  </a>
                )}
              </div>
            </Field>
          ))}
        </Card>
        <div className="flex flex-wrap items-center justify-end gap-2 rounded-[var(--radius-panel)] border border-line bg-surface p-3">
          <span className="mr-auto text-sm text-muted">{dirty ? "Alterações não salvas" : "Tudo salvo"}</span>
          <Button variant="outline" onClick={save} loading={saving} disabled={!dirty}>Salvar</Button>
          {offer.fase === "pre_lancamento" && <Button onClick={async () => { if (dirty) await save(); onAdvance(); }}>G3 · Passar para Em teste</Button>}
        </div>
      </div>
    </div>
  );
}
