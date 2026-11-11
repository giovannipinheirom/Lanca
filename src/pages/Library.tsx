import { useEffect, useState } from "react";
import { Download, Library as LibraryIcon } from "lucide-react";
import { toast } from "sonner";
import { backend } from "../lib/backend";
import { MENU_ORDER, TOOL_META } from "../lib/catalog";
import type { Generation, ToolId } from "../lib/types";
import { cn, errorMessage } from "../lib/utils";
import { Button, EmptyState, PageHeader, Spinner } from "../components/ui";
import { downloadZip, generationFiles } from "../lib/exportKit";
import { GenerationCard } from "../components/GenerationCard";

export function GenerationGrid({ tool }: { tool?: ToolId }) {
  const [items, setItems] = useState<Generation[] | null>(null);

  useEffect(() => {
    setItems(null);
    backend.listMyGenerations({ tool, savedOnly: true }).then(setItems).catch((e) => {
      toast.error(errorMessage(e));
      setItems([]);
    });
  }, [tool]);

  async function remove(g: Generation) {
    if (!confirm(`Excluir "${g.title || "este item"}" da biblioteca?`)) return;
    try {
      await backend.updateGeneration(g.id, { hidden: true, saved: false });
      setItems((list) => list?.filter((x) => x.id !== g.id) ?? null);
      toast.success("Item excluído");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const [zipping, setZipping] = useState(false);
  async function zipAll() {
    if (!items) return;
    setZipping(true);
    try {
      const r = await downloadZip(tool ? `biblioteca-${tool}` : "biblioteca", generationFiles(items));
      if (r.failed) toast.warning(`${r.failed} ${r.failed === 1 ? "arquivo ficou" : "arquivos ficaram"} de fora; os links estão no LEIA-ME do zip.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setZipping(false);
    }
  }

  if (!items) return <div className="flex justify-center py-16"><Spinner /></div>;
  if (items.length === 0) {
    return (
      <EmptyState
        icon={<LibraryIcon className="size-5" />}
        title="Nada salvo ainda"
        text="Quando você clicar em Salvar em um resultado, ele fica guardado aqui para baixar quando quiser."
      />
    );
  }
  return (
    <div>
      {/* Exportar sem prender: tudo o que está salvo sai num .zip (imagens, vídeos e copies em .txt) */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-muted">{items.length} {items.length === 1 ? "item" : "itens"} · tudo é seu e sai em arquivo comum</p>
        <Button variant="outline" size="sm" loading={zipping} onClick={zipAll}><Download className="size-4" /> Baixar tudo (.zip)</Button>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {items.map((g) => <GenerationCard key={g.id} g={g} onDelete={() => remove(g)} />)}
      </div>
    </div>
  );
}

export default function Library() {
  const [filter, setFilter] = useState<ToolId | "all">("all");
  return (
    <div>
      <PageHeader eyebrow="Arquivo" title="Biblioteca" subtitle="O que você salvou nas ferramentas, do mais novo para o mais antigo." />
      <div className="scroll-thin -mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="flex min-w-max border-b border-line" role="tablist" aria-label="Filtrar por ferramenta">
          {(["all", ...MENU_ORDER] as const).map((id) => {
            const Icon = id === "all" ? null : TOOL_META[id].icon;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={filter === id}
                onClick={() => setFilter(id)}
                className={cn("-mb-px flex h-9 items-center gap-1.5 border-b-2 px-3 text-sm", filter === id ? "border-primary font-medium text-fg" : "border-transparent text-muted hover:text-fg")}
              >
                {Icon && <Icon className="size-4" />}
                {id === "all" ? "Tudo" : TOOL_META[id].menuLabel}
              </button>
            );
          })}
        </div>
      </div>
      <GenerationGrid tool={filter === "all" ? undefined : filter} />
    </div>
  );
}
