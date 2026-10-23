import { Check, RefreshCw, Sparkles } from "lucide-react";
import type { CopyAngle } from "../../lib/types";
import { cn } from "../../lib/utils";
import { Badge, Button } from "../../components/ui";

// Ângulos traçados pela "Matriz": cada um com tensão, promessa e o que evitar
export function AngleList({ angles, selected, onSelect, onMore, onUse, loadingMore, using, useLabel = "Gerar com este ângulo" }: {
  angles: CopyAngle[];
  selected: number | null;
  onSelect: (i: number) => void;
  onMore: () => void;
  onUse: () => void;
  loadingMore: boolean;
  using: boolean;
  useLabel?: string;
}) {
  return (
    <div>
      <div className="grid gap-3 md:grid-cols-2">
        {angles.map((a, i) => (
          <button
            key={`${a.title}-${i}`}
            type="button"
            onClick={() => onSelect(i)}
            className={cn(
              "relative rounded-2xl border p-4 text-left transition",
              selected === i ? "border-primary bg-primary/5 ring-4 ring-primary/10" : "border-line bg-surface hover:border-primary/40",
            )}
          >
            {selected === i && <span className="absolute top-3 right-3 flex size-5 items-center justify-center rounded-full bg-primary text-white"><Check className="size-3" /></span>}
            <div className="mb-2 flex flex-wrap gap-1 pr-6">
              {a.tags.map((t) => <Badge key={t} tone={t === "Recomendado" ? "success" : "brand"}>{t}</Badge>)}
            </div>
            <p className="font-display font-semibold">{a.title}</p>
            <p className="mt-1 text-sm text-muted">{a.description}</p>
            <dl className="mt-3 space-y-1.5 text-xs">
              <div><dt className="inline font-semibold text-fg">Tensão: </dt><dd className="inline text-muted">{a.tension}</dd></div>
              <div><dt className="inline font-semibold text-fg">Promessa: </dt><dd className="inline text-muted">{a.promise}</dd></div>
              <div><dt className="inline font-semibold text-danger">Evitar: </dt><dd className="inline text-muted">{a.avoid}</dd></div>
            </dl>
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onMore} loading={loadingMore} disabled={using}><RefreshCw className="size-4" /> Gerar outros ângulos</Button>
        <Button variant="brand" onClick={onUse} loading={using} disabled={selected === null || loadingMore}><Sparkles className="size-4" /> {useLabel}</Button>
      </div>
    </div>
  );
}
