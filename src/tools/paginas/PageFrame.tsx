import { useEffect, useRef, useState } from "react";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { cn } from "../../lib/utils";
import type { Device } from "./frame";

export function DeviceToggle({ value, onChange }: { value: Device; onChange: (d: Device) => void }) {
  const items: [Device, typeof Monitor, string][] = [["desktop", Monitor, "Computador"], ["tablet", Tablet, "Tablet"], ["mobile", Smartphone, "Celular"]];
  return (
    <div className="flex gap-0.5 rounded-lg bg-surface-2 p-0.5">
      {items.map(([d, Icon, label]) => (
        <button
          key={d}
          type="button"
          onClick={() => onChange(d)}
          title={label}
          aria-label={label}
          className={cn("rounded-md p-1.5", value === d ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg")}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}

// Miniatura de página (cards e galeria): renderiza em 1280px e reduz, sem scripts
export function PageThumb({ html, className }: { html: string; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.25);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1280));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={box} className={cn("relative overflow-hidden bg-white", className)}>
      {html ? (
        <iframe
          title="Prévia"
          srcDoc={html}
          sandbox=""
          loading="lazy"
          tabIndex={-1}
          className="pointer-events-none absolute top-0 left-0 origin-top-left border-0"
          style={{ width: 1280, height: 1280 * 1.25, transform: `scale(${scale})` }}
        />
      ) : (
        <div className="absolute inset-0 animate-pulse bg-surface-2" />
      )}
    </div>
  );
}
