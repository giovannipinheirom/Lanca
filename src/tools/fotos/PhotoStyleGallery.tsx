import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Camera, Heart, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { backend } from "../../lib/backend";
import type { Template } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, EmptyState, Spinner } from "../../components/ui";
import type { ToolViewProps } from "../types";

type Sort = "recentes" | "usados" | "favoritos";

// Aba "Modelos" do Fotos Pro: estilos de ensaio por categoria, ordenação,
// curtidas e usos. Ao escolher, volta para o estúdio com o estilo aplicado.
export function PhotoStyleGallery({ goTo, setPick }: ToolViewProps) {
  const [items, setItems] = useState<Template[] | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todos");
  const [sort, setSort] = useState<Sort>("recentes");
  const [open, setOpen] = useState<Template | null>(null);

  useEffect(() => {
    backend.listTemplates("fotos").then(setItems).catch((e) => { toast.error(errorMessage(e)); setItems([]); });
  }, []);

  const categories = useMemo(() => ["Todos", ...new Set((items ?? []).map((t) => t.category))], [items]);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const out = (items ?? []).filter((t) =>
      (cat === "Todos" || t.category === cat) &&
      (sort !== "favoritos" || t.favorite) &&
      `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(term),
    );
    if (sort === "usados") out.sort((a, b) => b.uses - a.uses);
    else out.sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "") || a.sort - b.sort);
    return out;
  }, [items, q, cat, sort]);

  async function toggleFav(t: Template) {
    const fav = !t.favorite;
    const patch = (x: Template) => (x.id === t.id ? { ...x, favorite: fav, likes: Math.max(0, x.likes + (fav ? 1 : -1)) } : x);
    setItems((l) => l?.map(patch) ?? null);
    setOpen((o) => (o ? patch(o) : o));
    try {
      await backend.setFavorite(t.id, fav);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  function use(t: Template) {
    setPick({ template: t, mode: "remix" });
    goTo("criar");
  }

  if (!items) return <div className="flex justify-center py-16"><Spinner /></div>;

  if (open) {
    return (
      <div className="mx-auto max-w-3xl">
        <button onClick={() => setOpen(null)} className="mb-3 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Voltar</button>
        <div className="grid gap-6 md:grid-cols-[1fr_260px]">
          <img src={open.image_url} alt={open.name} className="w-full rounded-2xl border border-line object-cover" />
          <div>
            <Badge tone="brand">{open.category}</Badge>
            <h2 className="mt-2 font-display text-2xl font-bold">{open.name}</h2>
            <p className="mt-2 text-sm text-muted">{open.description}</p>
            <p className="mt-3 flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1"><Heart className="size-3.5" /> {open.likes}</span>
              <span className="flex items-center gap-1"><Camera className="size-3.5" /> {open.uses} usos</span>
            </p>
            <Button variant="brand" size="lg" className="mt-6 w-full" onClick={() => use(open)}><Sparkles className="size-4" /> Remixar este modelo</Button>
            <Button variant="ghost" className="mt-2 w-full" onClick={() => toggleFav(open)}>
              <Heart className={cn("size-4", open.favorite && "fill-danger text-danger")} /> {open.favorite ? "Favoritado" : "Favoritar"}
            </Button>
            <p className="mt-3 text-xs text-muted">A IA coloca você nesse ensaio, mantendo o seu rosto.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="relative mb-3">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar modelo por nome, descrição ou categoria..."
          className="h-10 w-full rounded-xl border border-line bg-surface pr-3 pl-9 text-sm outline-none focus:border-primary"
        />
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {categories.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={cn("rounded-full px-3 py-1 text-xs transition", cat === c ? "bg-primary text-white" : "bg-surface-2 text-muted hover:text-fg")}>
            {c}
          </button>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-line sm:block" />
        {([["recentes", "Recentes"], ["usados", "Mais usados"], ["favoritos", "Favoritos"]] as const).map(([id, label]) => (
          <button key={id} onClick={() => setSort(id)} className={cn("rounded-full border px-3 py-1 text-xs", sort === id ? "border-primary text-primary" : "border-line text-muted")}>
            {label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<Camera className="size-5" />} title={items.length ? "Nenhum modelo encontrado" : "Nenhum estilo cadastrado ainda"} text={items.length ? undefined : "O administrador adiciona estilos em Administração > Modelos."} />
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {list.map((t) => (
            <div key={t.id} className="group relative overflow-hidden rounded-2xl border border-line bg-surface">
              <button onClick={() => setOpen(t)} className="block w-full text-left">
                <div className="relative aspect-[4/5] overflow-hidden">
                  <img src={t.image_url} alt={t.name} loading="lazy" className="size-full object-cover transition group-hover:scale-[1.03]" />
                  <span className="absolute top-2 left-2 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-white uppercase">{t.category}</span>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-10 text-white">
                    <p className="font-display text-sm font-semibold">{t.name}</p>
                    <p className="line-clamp-2 text-[11px] text-white/80">{t.description}</p>
                    <p className="mt-1 flex gap-3 text-[10px] text-white/70">
                      <span className="flex items-center gap-1"><Heart className="size-3" /> {t.likes}</span>
                      <span className="flex items-center gap-1"><Camera className="size-3" /> {t.uses}</span>
                    </p>
                  </div>
                </div>
              </button>
              <button
                onClick={() => toggleFav(t)}
                className="absolute top-2 right-2 rounded-full bg-black/40 p-1.5 text-white hover:bg-black/60"
                aria-label={t.favorite ? "Remover dos favoritos" : "Favoritar"}
              >
                <Heart className={cn("size-3.5", t.favorite && "fill-danger text-danger")} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
