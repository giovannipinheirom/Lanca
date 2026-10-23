import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, Copy as CopyIcon, History, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { backend } from "../../lib/backend";
import type { CopyResult, Generation } from "../../lib/types";
import { errorMessage, formatDateTime } from "../../lib/utils";
import { Badge, Button, EmptyState, Modal, Spinner } from "../../components/ui";
import { CopyContent } from "./CopyContent";
import { copyText, plainText } from "./clipboard";

// Aba "Histórico": todas as copies geradas (salvas ou não), mais recentes primeiro
export default function CopiesHistory() {
  const [items, setItems] = useState<Generation[] | null>(null);
  const [open, setOpen] = useState<Generation | null>(null);

  useEffect(() => {
    backend.listMyGenerations({ tool: "copies", limit: 100 }).then(setItems).catch((e) => {
      toast.error(errorMessage(e));
      setItems([]);
    });
  }, []);

  async function toggleSave(g: Generation) {
    try {
      await backend.updateGeneration(g.id, { saved: !g.saved });
      const next = { ...g, saved: !g.saved };
      setItems((list) => list?.map((x) => (x.id === g.id ? next : x)) ?? null);
      if (open?.id === g.id) setOpen(next);
      toast.success(g.saved ? "Removida da biblioteca" : "Salva na biblioteca");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function remove(g: Generation) {
    if (!confirm(`Excluir "${g.title || "esta copy"}" do histórico?`)) return;
    try {
      await backend.updateGeneration(g.id, { hidden: true, saved: false });
      setItems((list) => list?.filter((x) => x.id !== g.id) ?? null);
      setOpen(null);
      toast.success("Copy excluída");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  if (!items) return <div className="flex justify-center py-16"><Spinner /></div>;
  if (items.length === 0) {
    return <EmptyState icon={<History className="size-5" />} title="Nenhuma copy ainda" text="As copies que você gerar no Robô de Copy aparecem aqui." />;
  }

  const result = open?.content as CopyResult | undefined;

  return (
    <div className="space-y-2">
      {items.map((g) => {
        const r = g.content as CopyResult | undefined;
        return (
          <div key={g.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
            <button onClick={() => setOpen(g)} className="min-w-0 flex-1 text-left">
              <p className="truncate font-medium">{g.title || "Copy"}</p>
              <p className="mt-0.5 truncate text-xs text-muted">
                {[r?.type_label, r?.copywriter, formatDateTime(g.created_at)].filter(Boolean).join(" · ")}
              </p>
              {r?.main && <p className="mt-1 line-clamp-2 text-sm text-muted">{plainText(r.main).slice(0, 220)}</p>}
            </button>
            {g.saved && <Badge tone="brand" className="hidden sm:inline-flex">Salva</Badge>}
            {r?.main && (
              <button onClick={() => copyText(r.main)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Copiar"><CopyIcon className="size-4" /></button>
            )}
            <button onClick={() => remove(g)} className="rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger" aria-label="Excluir"><Trash2 className="size-4" /></button>
          </div>
        );
      })}

      <Modal
        open={!!open}
        onClose={() => setOpen(null)}
        title={open?.title || "Copy"}
        wide
        footer={open && (
          <Button variant="outline" onClick={() => toggleSave(open)}>
            {open.saved ? <><BookmarkCheck className="size-4 text-primary" /> Salva na biblioteca</> : <><Bookmark className="size-4" /> Salvar na biblioteca</>}
          </Button>
        )}
      >
        {result?.main ? (
          <>
            <div className="mb-4 flex flex-wrap gap-1">
              {result.type_label && <Badge tone="brand">{result.type_label}</Badge>}
              {result.copywriter && <Badge>{result.copywriter}</Badge>}
              {result.angle && <Badge tone="success">{result.angle.title}</Badge>}
            </div>
            <CopyContent result={result} />
          </>
        ) : (
          <p className="text-sm text-muted">Esta copy não tem conteúdo salvo.</p>
        )}
      </Modal>
    </div>
  );
}
