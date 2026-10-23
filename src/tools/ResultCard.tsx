import { AlertTriangle, Bookmark, BookmarkCheck, Download, Loader2, Terminal, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { backend } from "../lib/backend";
import { downloadFile } from "../lib/images";
import { cn, errorMessage } from "../lib/utils";
import { Button } from "../components/ui";
import type { RunItem } from "./useImageRuns";

const ext = (url: string) => (/^data:image\/jpeg|\.jpe?g($|\?)/.test(url) ? "jpg" : "png");

// Card de um resultado (Thumbnails, Fotos Pro): Baixar, Salvar, Prompt e Excluir
export function ResultCard({ item, aspectClass, label, filePrefix, onOpen, onChange, onRemove }: {
  item: RunItem;
  aspectClass: string;
  label?: string;
  filePrefix: string;
  onOpen: (url: string) => void;
  onChange: (patch: Partial<RunItem>) => void;
  onRemove: () => void;
}) {
  const g = item.generation;

  async function toggleSave() {
    if (!g) return;
    try {
      await backend.updateGeneration(g.id, { saved: !g.saved });
      onChange({ generation: { ...g, saved: !g.saved } });
      toast.success(g.saved ? "Removido da biblioteca" : "Salvo na biblioteca");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function remove() {
    if (g) {
      try {
        await backend.updateGeneration(g.id, { hidden: true, saved: false });
      } catch (e) {
        return toast.error(errorMessage(e));
      }
    }
    onRemove();
  }

  function copyPrompt() {
    const prompt = String(g?.content?.prompt ?? "");
    if (!prompt) return toast.error("Prompt indisponível");
    navigator.clipboard.writeText(prompt).then(() => toast.success("Prompt copiado"), () => toast.error("Não foi possível copiar"));
  }

  return (
    <div>
      <div className={cn("relative overflow-hidden rounded-2xl border border-line bg-surface-2", aspectClass)}>
        {item.status === "done" && g?.file_url && (
          <button onClick={() => onOpen(g.file_url!)} className="size-full" aria-label="Ver em tamanho grande">
            <img src={g.file_url} alt={g.title} className="size-full object-cover" />
          </button>
        )}
        {item.status === "running" && (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-primary/10 to-accent/10 text-xs text-muted">
            <Loader2 className="size-6 animate-spin text-primary" /> GERANDO...
          </div>
        )}
        {item.status === "queued" && <div className="flex size-full items-center justify-center text-[11px] font-semibold tracking-wider text-muted/70">NA FILA</div>}
        {item.status === "error" && (
          <div className="flex size-full flex-col items-center justify-center gap-1 p-3 text-center text-xs text-danger">
            <AlertTriangle className="size-5" /> {item.error}
          </div>
        )}
      </div>
      {item.status === "done" && g && (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {label && <span className="mr-auto text-[11px] font-medium text-primary">{label}</span>}
          <button onClick={() => downloadFile(g.file_url!, `${filePrefix}-${g.id.slice(0, 8)}.${ext(g.file_url!)}`)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-fg"><Download className="size-3.5" /> Baixar</button>
          <button onClick={toggleSave} className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-xs", g.saved ? "bg-primary/10 text-primary" : "text-muted hover:bg-surface-2 hover:text-fg")}>
            {g.saved ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />} {g.saved ? "Salvo" : "Salvar"}
          </button>
          <button onClick={copyPrompt} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-fg"><Terminal className="size-3.5" /> Prompt</button>
          <button onClick={remove} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-danger/10 hover:text-danger" aria-label="Excluir"><Trash2 className="size-3.5" /></button>
        </div>
      )}
    </div>
  );
}

// Aviso quando a fila parou por falta de crédito, acesso ou chave
export function BlockedBanner({ blocked }: { blocked: { message: string; code?: string } | null }) {
  if (!blocked) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
      <AlertTriangle className="size-4" />
      <span className="flex-1">{blocked.message}</span>
      {blocked.code === "MISSING_USER_KEY" && <Link to="/configuracoes?aba=api"><Button size="sm" variant="outline">Cadastrar chave</Button></Link>}
      {(blocked.code === "NO_CREDITS" || blocked.code === "TOOL_LOCKED") && <Link to="/configuracoes?aba=plano"><Button size="sm" variant="outline">Ver planos</Button></Link>}
    </div>
  );
}
