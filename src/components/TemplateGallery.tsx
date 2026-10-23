import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Grid2x2, Heart, Search, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { backend } from "../lib/backend";
import type { Template, ToolId } from "../lib/types";
import { cn, errorMessage } from "../lib/utils";
import { Badge, Button, EmptyState, Spinner } from "./ui";
import type { ToolViewProps } from "../tools/types";

// Aba "Modelos" das ferramentas: busca, filtros por categoria, favoritos e
// a tela de detalhe com "Remixar com IA" e "Usar como base".
export function TemplateGallery({ tool, goTo, setPick }: ToolViewProps & { tool: ToolId }) {
  const [items, setItems] = useState<Template[] | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todos");
  const [open, setOpen] = useState<Template | null>(null);

  useEffect(() => {
    backend.listTemplates(tool).then(setItems).catch((e) => { toast.error(errorMessage(e)); setItems([]); });
  }, [tool]);

  const categories = useMemo(() => ["Todos", ...new Set((items ?? []).map((t) => t.category)), "Favoritos"], [items]);
  const filtered = (items ?? []).filter((t) =>
    (cat === "Todos" || (cat === "Favoritos" ? t.favorite : t.category === cat)) &&
    (t.name + " " + t.category).toLowerCase().includes(q.trim().toLowerCase()),
  );

  async function toggleFav(t: Template) {
    const fav = !t.favorite;
    setItems((list) => list?.map((x) => (x.id === t.id ? { ...x, favorite: fav } : x)) ?? null);
    setOpen((o) => (o?.id === t.id ? { ...o, favorite: fav } : o));
    try {
      await backend.setFavorite(t.id, fav);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  function use(t: Template, mode: "remix" | "base") {
    setPick({ template: t, mode });
    goTo("criar");
  }

  if (!items) return <div className="flex justify-center py-16"><Spinner /></div>;

  if (open) {
    return (
      <div className="mx-auto max-w-3xl">
        <button onClick={() => setOpen(null)} className="mb-2 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Voltar</button>
        <h2 className="mb-3 font-display text-lg font-bold uppercase">{open.name}</h2>
        <div className="flex justify-center rounded-2xl bg-surface-2 p-4">
          <img src={open.image_url} alt={open.name} className="max-h-[60vh] rounded-xl object-contain" />
        </div>
        <Badge tone="brand" className="mt-3">{open.category}</Badge>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="primary" size="lg" className="flex-1" onClick={() => use(open, "remix")}><Wand2 className="size-4" /> Remixar com IA</Button>
          <Button variant="ghost" size="lg" onClick={() => use(open, "base")}>Usar como base</Button>
          <button onClick={() => toggleFav(open)} className="rounded-xl p-3 text-muted hover:bg-surface-2" aria-label={open.favorite ? "Remover dos favoritos" : "Favoritar"}>
            <Heart className={cn("size-5", open.favorite && "fill-danger text-danger")} />
          </button>
        </div>
        <p className="mt-2 text-xs text-muted"><strong>Remixar</strong> copia o estilo do modelo com a sua foto e a sua copy. <strong>Usar como base</strong> dá mais liberdade para a IA criar algo novo.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="relative mb-3 max-w-md">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar template..."
          className="h-10 w-full rounded-xl border border-line bg-surface pr-3 pl-9 text-sm outline-none focus:border-primary"
        />
      </div>
      <div className="mb-5 flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={cn("rounded-full px-3 py-1 text-xs transition", cat === c ? "bg-primary text-white" : "bg-surface-2 text-muted hover:text-fg")}
          >
            {c}
          </button>
        ))}
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Grid2x2 className="size-5" />}
          title={items.length === 0 ? "Nenhum modelo cadastrado ainda" : "Nenhum modelo encontrado"}
          text={items.length === 0 ? "O administrador adiciona modelos em Administração > Modelos." : undefined}
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((t) => (
            <div key={t.id} className="group">
              <button onClick={() => setOpen(t)} className="relative block aspect-[4/5] w-full overflow-hidden rounded-2xl border border-line bg-surface-2">
                <img src={t.image_url} alt={t.name} loading="lazy" className="size-full object-cover transition group-hover:scale-[1.03]" />
              </button>
              <div className="mt-2 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold uppercase">{t.name}</p>
                  <p className="text-[11px] text-muted">{t.category}</p>
                </div>
                <button onClick={() => toggleFav(t)} className="rounded-lg p-1 text-muted hover:text-danger" aria-label={t.favorite ? "Remover dos favoritos" : "Favoritar"}>
                  <Heart className={cn("size-4", t.favorite && "fill-danger text-danger")} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
