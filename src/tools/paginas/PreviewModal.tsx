import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "../../lib/utils";
import { DeviceToggle } from "./PageFrame";
import { DEVICE_WIDTH, PAGE_SANDBOX, type Device } from "./frame";

// Prévia em tela cheia com computador / tablet / celular
export function PreviewModal({ html, title, onClose, actions }: { html: string; title: string; onClose: () => void; actions?: ReactNode }) {
  const [device, setDevice] = useState<Device>("desktop");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const width = DEVICE_WIDTH[device];
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/80 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex flex-wrap items-center gap-3 border-b border-white/10 bg-surface px-4 py-2.5">
        <p className="min-w-0 flex-1 truncate font-display font-semibold">{title}</p>
        <DeviceToggle value={device} onChange={setDevice} />
        <div className="flex items-center gap-2">{actions}</div>
        <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Fechar"><X className="size-5" /></button>
      </div>
      <div className="flex flex-1 justify-center overflow-hidden p-3">
        <iframe
          title={title}
          srcDoc={html}
          sandbox={PAGE_SANDBOX}
          className={cn("h-full rounded-xl border-0 bg-white shadow-2xl transition-all", !width && "w-full")}
          style={width ? { width } : undefined}
        />
      </div>
    </div>
  );
}
