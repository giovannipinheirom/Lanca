import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowUpRight } from "lucide-react";
import { useApp } from "../../../state/appContext";
import { backend } from "../../../lib/backend";
import { MENU_ORDER, TOOL_META } from "../../../lib/catalog";
import { AWARENESS } from "../../../lib/offerMethod";
import type { Generation, Hypothesis, Offer } from "../../../lib/types";
import { cn, errorMessage } from "../../../lib/utils";
import { Badge, Button, Card, Field, Input, Select } from "../../../components/ui";
import { GenerationCard } from "../../../components/GenerationCard";
import { Section } from "./shared";

const STATUS: { value: Hypothesis["status"]; label: string; tone: "neutral" | "success" | "danger" }[] = [
  { value: "aberta", label: "aberta", tone: "neutral" },
  { value: "confirmada", label: "confirmada", tone: "success" },
  { value: "refutada", label: "refutada", tone: "danger" },
];

// Aba Criação (F3): as 9 ferramentas abrem com o DNA da oferta; cada criativo declara a hipótese que testa.
export function CreationTab({ offer }: { offer: Offer }) {
  const { toolById, access } = useApp();
  const [gens, setGens] = useState<Generation[] | null>(null);
  const [hyps, setHyps] = useState<Hypothesis[]>([]);
  const [draft, setDraft] = useState({ angulo: "", consciencia: "", hipotese: "", refutada_se: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    backend.listMyGenerations({ offerId: offer.id }).then((g) => setGens(g.filter((x) => MENU_ORDER.includes(x.tool_id)))).catch(() => setGens([]));
    backend.listHypotheses(offer.id).then(setHyps).catch(() => setHyps([]));
  }, [offer.id]);

  async function add() {
    setSaving(true);
    try {
      const h = await backend.createHypothesis({ offer_id: offer.id, ...draft });
      setHyps((x) => [h, ...x]);
      setDraft({ angulo: "", consciencia: "", hipotese: "", refutada_se: "" });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function setStatus(h: Hypothesis, status: Hypothesis["status"]) {
    setHyps((x) => x.map((y) => (y.id === h.id ? { ...y, status } : y)));
    try { await backend.updateHypothesis(h.id, { status }); } catch (e) { toast.error(errorMessage(e)); }
  }

  const usedBy = (h: Hypothesis) => (gens ?? []).filter((g) => g.hypothesis_id === h.id).length;

  return (
    <div className="space-y-8">
      <Section title="Criar para esta oferta" aside={<p className="hidden text-sm text-muted md:block">O DNA vai junto para a IA; a geração volta para cá.</p>}>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-panel)] border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
          {MENU_ORDER.map((id) => {
            const meta = TOOL_META[id];
            const tool = toolById(id);
            const Icon = meta.icon;
            const a = access[id];
            const off = !tool?.enabled || tool?.coming_soon;
            return (
              <Link
                key={id}
                to={`${meta.path}?oferta=${offer.id}`}
                aria-disabled={off || undefined}
                className={cn("flex items-center gap-3 bg-surface p-3.5 hover:bg-surface-2", off && "pointer-events-none opacity-50")}
              >
                <Icon className="size-5 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{tool?.name ?? meta.menuLabel}</span>
                  {a?.status === "locked" && <span className="block font-mono text-xs text-muted">bloqueada</span>}
                  {a?.status === "trial" && <span className="block font-mono text-xs text-primary-ink">{a.trials_left} grátis</span>}
                </span>
                <ArrowUpRight className="size-4 text-muted" />
              </Link>
            );
          })}
        </div>
      </Section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Section title="Hipóteses" aside={<span className="font-mono text-xs text-muted">{hyps.filter((h) => h.status === "aberta").length} abertas</span>}>
          {hyps.length === 0 ? (
            <p className="rounded-[var(--radius-panel)] border border-dashed border-line-strong p-5 text-sm text-muted">
              Cada criativo testa uma ideia. Escreva a hipótese (e quando ela cai) antes de gerar: depois, os resultados dizem se ela se confirmou.
            </p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface">
              {hyps.map((h) => (
                <li key={h.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      {h.angulo && <span className="font-medium">{h.angulo} · </span>}
                      {h.hipotese}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {h.refutada_se && <>Refutada se: {h.refutada_se} · </>}
                      {AWARENESS.find((a) => a.id === h.consciencia)?.label ?? ""}{h.consciencia ? " · " : ""}
                      {usedBy(h)} {usedBy(h) === 1 ? "criativo" : "criativos"}
                    </p>
                  </div>
                  <div className="flex gap-1" role="group" aria-label="Situação da hipótese">
                    {STATUS.map((s) => (
                      <button key={s.value} onClick={() => setStatus(h, s.value)} aria-pressed={h.status === s.value} className="rounded-[2px]">
                        <Badge tone={h.status === s.value ? s.tone : "neutral"} className={h.status === s.value ? "" : "opacity-50 hover:opacity-100"}>{s.label}</Badge>
                      </button>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Card className="h-fit space-y-4 p-5">
          <h3 className="font-display text-lg font-bold">Nova hipótese</h3>
          <Field label="Ângulo"><Input value={draft.angulo} maxLength={300} onChange={(e) => setDraft({ ...draft, angulo: e.target.value })} placeholder="Ex.: culpa de mãe" /></Field>
          <Field label="Nível de consciência">
            <Select value={draft.consciencia} onChange={(e) => setDraft({ ...draft, consciencia: e.target.value })}>
              <option value="">Escolher</option>
              {AWARENESS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </Select>
          </Field>
          <Field label="Hipótese"><Input value={draft.hipotese} maxLength={1000} onChange={(e) => setDraft({ ...draft, hipotese: e.target.value })} placeholder="Ex.: gancho de culpa dá CTR acima de 1,5%" /></Field>
          <Field label="Refutada se"><Input value={draft.refutada_se} maxLength={500} onChange={(e) => setDraft({ ...draft, refutada_se: e.target.value })} placeholder="Ex.: CTR abaixo de 0,8% com R$ 30" /></Field>
          <Button className="w-full" onClick={add} loading={saving} disabled={!draft.hipotese.trim()}>Registrar hipótese</Button>
        </Card>
      </div>

      <Section title="Gerado para esta oferta" aside={<span className="font-mono text-xs text-muted">{gens?.length ?? 0}</span>}>
        {gens && gens.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {gens.map((g) => <GenerationCard key={g.id} g={g} compact />)}
          </div>
        ) : (
          <p className="text-sm text-muted">Nada ainda. Abra uma ferramenta acima: o que for gerado com a oferta aparece aqui.</p>
        )}
      </Section>
    </div>
  );
}
