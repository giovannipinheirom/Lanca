import { Download, FileText, Trash2 } from "lucide-react";
import { TOOL_META } from "../lib/catalog";
import type { Generation } from "../lib/types";
import { cn, formatDate } from "../lib/utils";

const KIND_LABEL: Record<Generation["kind"], string> = {
  image: "PNG", video: "MP4", text: "TXT", page: "HTML", carousel: "PNG", slides: "PDF",
};

export function GenerationCard({ g, onDelete, compact }: { g: Generation; onDelete?: () => void; compact?: boolean }) {
  const meta = TOOL_META[g.tool_id];
  const Icon = meta?.icon ?? FileText;
  const preview = g.thumb_url ?? (g.kind === "image" ? g.file_url : null);
  // Copies: mostra o começo do texto no lugar da imagem
  const text = g.kind === "text" && typeof g.content?.main === "string" ? g.content.main.replace(/\*\*/g, "") : null;
  return (
    <div className="group overflow-hidden rounded-2xl border border-line bg-surface">
      <div className={cn("relative bg-surface-2", compact ? "aspect-[4/3]" : "aspect-square")}>
        {preview ? (
          <img src={preview} alt={g.title} className="size-full object-cover" loading="lazy" />
        ) : text ? (
          <p className={cn("size-full overflow-hidden p-3 text-muted", compact ? "text-[9px] leading-snug" : "text-[11px] leading-relaxed")}>{text.slice(0, 400)}</p>
        ) : (
          <div className="flex size-full items-center justify-center" style={{ background: `linear-gradient(135deg, ${meta?.color ?? "#888"}33, transparent)` }}>
            <Icon className="size-8" style={{ color: meta?.color }} />
          </div>
        )}
        <span className="absolute top-2 right-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white">{KIND_LABEL[g.kind]}</span>
      </div>
      {!compact && (
        <div className="flex items-center gap-2 p-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{g.title || meta?.menuLabel}</p>
            <p className="text-xs text-muted">{meta?.menuLabel} · {formatDate(g.created_at)}</p>
          </div>
          {g.file_url && (
            <a href={g.file_url} download target="_blank" rel="noreferrer" className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Baixar">
              <Download className="size-4" />
            </a>
          )}
          {onDelete && (
            <button onClick={onDelete} className="rounded-lg p-1.5 text-muted hover:bg-danger/10 hover:text-danger" aria-label="Excluir">
              <Trash2 className="size-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
