import { useEffect, useState } from "react";
import { Library as LibraryIcon } from "lucide-react";
import { toast } from "sonner";
import { backend } from "../lib/backend";
import { MENU_ORDER, TOOL_META } from "../lib/catalog";
import type { Generation, ToolId } from "../lib/types";
import { cn, errorMessage } from "../lib/utils";
import { EmptyState, PageHeader, Spinner } from "../components/ui";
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
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((g) => <GenerationCard key={g.id} g={g} onDelete={() => remove(g)} />)}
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
