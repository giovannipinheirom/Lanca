import { useState } from "react";
import { Check, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { backend } from "../../lib/backend";
import { useModel } from "../../state/models";
import type { CopyVariation } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, Modal, Select, Textarea } from "../../components/ui";
import type { CopyPair } from "./useBatch";

export function CopyMastersModal({ open, onClose, onUse }: {
  open: boolean;
  onClose: () => void;
  onUse: (copies: CopyPair[]) => void;
}) {
  const [model] = useModel("text");
  const [audience, setAudience] = useState("");
  const [count, setCount] = useState(3);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<CopyVariation[] | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  async function generate() {
    setLoading(true);
    try {
      const list = await backend.copyMasters({ audience, count, model });
      setResults(list);
      setSelected(new Set(list.map((_, i) => i)));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  function use() {
    if (!results) return;
    onUse(results.filter((_, i) => selected.has(i)).map(({ headline, subheadline }) => ({ headline, subheadline })));
    setResults(null);
    onClose();
  }

  const toggle = (i: number) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(i)) n.delete(i); else n.add(i);
    return n;
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Escrever com os 5 Mestres da Copy"
      wide
      footer={results ? (
        <>
          <Button variant="ghost" onClick={() => setResults(null)}>Gerar de novo</Button>
          <Button onClick={use} disabled={selected.size === 0}>Usar {selected.size} {selected.size === 1 ? "opção" : "opções"}</Button>
        </>
      ) : (
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={generate} loading={loading} className="bg-orange-500 hover:bg-orange-500 hover:brightness-110" disabled={audience.trim().length < 10}>
            <Sparkles className="size-4" /> Gerar Variações de Alta Conversão
          </Button>
        </>
      )}
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Users className="size-5" /></span>
        <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">Avatar Research + Comitê dos 5 Mestres criando do zero</p>
      </div>

      {!results ? (
        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-muted uppercase">Qual é o público para quem você tá escrevendo esse anúncio?</span>
            <Textarea
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="Ex: mulheres 30-45, classe B, frustradas com dietas que não funcionam, já tentaram low-carb e jejum, querem resultado real em 30 dias..."
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-muted uppercase">Quantas opções de criativos de alta conversão deseja gerar?</span>
            <Select value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} {n === 1 ? "opção" : "opções"}</option>)}
            </Select>
          </label>
          <p className="text-xs text-muted">
            A IA roda internamente um <strong>Avatar Research</strong> (Kennedy + Schwartz) e revisa cada variação com o <strong>Comitê dos 5 Mestres</strong> (Kennedy, Schwartz, Halbert, Deutsch, Hormozi). Conforme políticas Meta Ads.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {results.map((v, i) => (
            <button
              key={i}
              type="button"
              onClick={() => toggle(i)}
              className={cn("flex w-full items-start gap-3 rounded-xl border p-3 text-left transition", selected.has(i) ? "border-primary bg-primary/5" : "border-line")}
            >
              <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border", selected.has(i) ? "border-primary bg-primary text-white" : "border-line")}>
                {selected.has(i) && <Check className="size-3.5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display font-semibold">{v.headline}</span>
                <span className="block text-sm text-muted">{v.subheadline}</span>
                <span className="mt-1.5 flex flex-wrap gap-1">
                  {v.angle && <Badge tone="brand">{v.angle}</Badge>}
                  {v.master && <Badge>{v.master}</Badge>}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
