import { Download, FileText, Trash2 } from "lucide-react";
import { TOOL_META } from "../lib/catalog";
import type { Generation } from "../lib/types";
import { cn, formatDate } from "../lib/utils";

const KIND_LABEL: Record<Generation["kind"], string> = {
  image: "PNG", video: "MP4", text: "TXT", page: "HTML", carousel: "PNG", slides: "PDF",
};

// Item gerado (biblioteca, recentes, aba Criação da oferta). A prévia ocupa o espaço reservado, sem salto de layout.
export function GenerationCard({ g, onDelete, compact }: { g: Generation; onDelete?: () => void; compact?: boolean }) {
  const meta = TOOL_META[g.tool_id];
  const Icon = meta?.icon ?? FileText;
  const preview = g.thumb_url ?? (g.kind === "image" ? g.file_url : null);
  // Copies: mostra o começo do texto no lugar da imagem
  const text = g.kind === "text" && typeof g.content?.main === "string" ? g.content.main.replace(/\*\*/g, "") : null;
  return (
    <div className="group overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface hover:border-line-strong">
      <div className={cn("relative bg-surface-2", compact ? "aspect-[4/3]" : "aspect-square")}>
        {preview ? (
          <img src={preview} alt={g.title} className="size-full object-cover" loading="lazy" />
        ) : text ? (
          <p className={cn("size-full overflow-hidden p-3 text-muted", compact ? "text-xs leading-snug" : "text-sm leading-relaxed")}>{text.slice(0, 400)}</p>
        ) : (
          <div className="flex size-full items-center justify-center text-muted">
            <Icon className="size-8" />
          </div>
        )}
        <span className="absolute top-2 right-2 rounded-full bg-black/55 px-2 text-xs leading-5 font-medium text-white backdrop-blur-md">{KIND_LABEL[g.kind]}</span>
        {g.offer_id && <span className="absolute top-2 left-2 h-1.5 w-6 bg-primary" title="Gerado para uma oferta" />}
      </div>
      {!compact && (
        <div className="flex items-center gap-2 border-t border-line p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{g.title || meta?.menuLabel}</p>
            <p className="font-mono text-xs text-muted">{meta?.menuLabel} · {formatDate(g.created_at)}</p>
          </div>
          {g.file_url && (
            <a href={g.file_url} download target="_blank" rel="noreferrer" className="rounded-[var(--radius-control)] p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Baixar">
              <Download className="size-4" />
            </a>
          )}
          {onDelete && (
            <button onClick={onDelete} className="rounded-[var(--radius-control)] p-1.5 text-muted hover:bg-danger/10 hover:text-danger" aria-label="Excluir">
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
