import { useEffect, useMemo, useState } from "react";
import { Eye, LayoutTemplate, Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, EmptyState, Input, Spinner } from "../../components/ui";
import type { ToolViewProps } from "../types";
import { PageThumb } from "./PageFrame";
import { PreviewModal } from "./PreviewModal";
import { listPageTemplates, templateHtml, toTemplate, type PageTemplate } from "./templates";

// Aba Modelos das Páginas: templates prontos com prévia, "Usar este" e "Remixar"
export function PageTemplateGallery({ goTo, setPick }: ToolViewProps) {
  const [items, setItems] = useState<PageTemplate[] | null>(null);
  const [htmls, setHtmls] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [preview, setPreview] = useState<PageTemplate | null>(null);

  useEffect(() => {
    listPageTemplates().then((list) => {
      setItems(list);
      list.forEach((t) => templateHtml(t).then((h) => setHtmls((m) => ({ ...m, [t.id]: h }))).catch(() => {}));
    }).catch((e) => {
      toast.error(errorMessage(e));
      setItems([]);
    });
  }, []);

  const categories = useMemo(() => ["Todas", ...new Set((items ?? []).map((t) => t.category))], [items]);
  const filtered = (items ?? []).filter((t) =>
    (category === "Todas" || t.category === category) &&
    `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(query.trim().toLowerCase()));

  async function use(t: PageTemplate, mode: "base" | "remix") {
    try {
      setPick({ template: await toTemplate(t), mode });
      setPreview(null);
      goTo("criar");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  if (!items) return <div className="flex justify-center py-16"><Spinner /></div>;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input className="pl-9" placeholder="Buscar template" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={cn("rounded-[2px] border px-3 py-1 text-sm", category === c ? "border-primary bg-primary text-white" : "border-line text-muted hover:text-fg")}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<LayoutTemplate className="size-5" />} title="Nenhum template encontrado" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <div key={t.id} className="group overflow-hidden rounded-2xl border border-line bg-surface">
              <button onClick={() => setPreview(t)} className="relative block w-full text-left" aria-label={`Ver ${t.name}`}>
                <PageThumb html={htmls[t.id] ?? ""} className="aspect-[4/3] w-full" />
                <span className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition group-hover:bg-black/30 group-hover:opacity-100">
                  <span className="flex items-center gap-1.5 rounded-[2px] bg-white px-3 py-1.5 text-xs font-semibold text-black"><Eye className="size-3.5" /> Ver prévia</span>
                </span>
              </button>
              <div className="flex items-center gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{t.name}</p>
                  <p className="truncate text-xs text-muted">{t.description}</p>
                </div>
                <Badge>{t.category}</Badge>
              </div>
              <div className="flex gap-2 px-3 pb-3">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => use(t, "base")}>Usar este</Button>
                <Button size="sm" variant="soft" className="flex-1" onClick={() => use(t, "remix")}><Sparkles className="size-3.5" /> Remixar</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <PreviewModal
          html={htmls[preview.id] ?? ""}
          title={preview.name}
          onClose={() => setPreview(null)}
          actions={(
            <>
              <Button size="sm" variant="soft" onClick={() => use(preview, "remix")}><Sparkles className="size-3.5" /> Remixar</Button>
              <Button size="sm" onClick={() => use(preview, "base")}>Usar este</Button>
            </>
          )}
        />
      )}
    </div>
  );
}
