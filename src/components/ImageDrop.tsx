import { useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";
import { fileToInputImage, inputImageSrc } from "../lib/images";
import type { InputImage } from "../lib/types";
import { cn, errorMessage } from "../lib/utils";

// Área de envio de imagens (clique ou arraste), com miniaturas e botão de remover
export function ImageDrop({ images, onChange, max = 1, keepPng, large, label, hint }: {
  images: InputImage[];
  onChange: (images: InputImage[]) => void;
  max?: number;
  keepPng?: boolean;
  large?: boolean;
  label?: string;
  hint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const room = max - images.length;
      const list = await Promise.all(Array.from(files).slice(0, Math.max(room, max === 1 ? 1 : 0)).map((f) => fileToInputImage(f, 1280, keepPng)));
      onChange(max === 1 ? list.slice(0, 1) : [...images, ...list].slice(0, max));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  const canAdd = images.length < max || max === 1;

  return (
    <div className="flex flex-wrap gap-3">
      {images.map((im, i) => (
        <div key={i} className={cn("group relative overflow-hidden rounded-xl border border-line bg-surface-2", large ? "h-56 w-44" : "size-20")}>
          <img src={inputImageSrc(im)} alt="" className="size-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(images.filter((_, j) => j !== i))}
            className="absolute top-1 right-1 rounded-full bg-black/60 p-1 text-white opacity-90 hover:bg-black"
            aria-label="Remover imagem"
          >
            <X className="size-3" />
          </button>
        </div>
      ))}
      {canAdd && (max === 1 ? images.length === 0 : true) && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-muted transition hover:border-primary/50 hover:text-primary",
            over ? "border-primary bg-primary/5 text-primary" : "border-line",
            large ? "h-56 w-full max-w-xl" : "size-20",
          )}
        >
          <span className={cn("flex items-center justify-center rounded-full bg-primary/10 text-primary", large ? "size-12" : "size-8")}>
            <Upload className={large ? "size-5" : "size-4"} />
          </span>
          {large && <span className="text-sm font-medium text-fg">{busy ? "Carregando..." : label ?? "Clique para carregar ou arraste"}</span>}
          {large && <span className="text-xs">{hint ?? "PNG, JPG ou WEBP até 10MB"}</span>}
          {!large && busy && <span className="text-[10px]">...</span>}
        </button>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple={max > 1} className="hidden" onChange={(e) => add(e.target.files)} />
    </div>
  );
}
