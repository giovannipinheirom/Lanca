import { forwardRef, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { ImagePlus } from "lucide-react";
import type { CarouselData, CarouselFormat, CarouselLayer, CarouselSlide } from "../../lib/types";
import { initials } from "../../lib/utils";
import { BASE_W, heightOf } from "./templates";

// Desenha um slide na base de 1080 px e reduz para a largura pedida.
// Com `editable`, os elementos podem ser arrastados, redimensionados e os textos editados com dois cliques.
interface Props {
  slide: CarouselSlide;
  data: CarouselData;
  format: CarouselFormat;
  width: number;
  editable?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onBeginChange?: () => void;
  onChangeLayer?: (id: string, patch: Partial<CarouselLayer>) => void;
}

function AuthorBlock({ layer, data }: { layer: CarouselLayer; data: CarouselData }) {
  const a = data.author;
  const size = layer.size ?? 30;
  const tweet = layer.variant === "tweet";
  const avatar = size * (tweet ? 2.2 : 1.7);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: size * 0.5, color: layer.color, fontFamily: "Inter, sans-serif" }}>
      {a.avatar ? (
        <img src={a.avatar} alt="" crossOrigin="anonymous" style={{ width: avatar, height: avatar, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
      ) : (
        <div style={{ width: avatar, height: avatar, borderRadius: "50%", background: "#6d5efc", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: avatar * 0.4, flexShrink: 0 }}>
          {initials(a.name || "Você")}
        </div>
      )}
      <div style={{ lineHeight: 1.2, minWidth: 0, display: tweet ? "block" : "flex", gap: size * 0.35, alignItems: "baseline", whiteSpace: "nowrap" }}>
        <div style={{ fontWeight: 800, fontSize: size }}>{a.name || "Seu nome"}{tweet && <span style={{ color: "#1d9bf0", marginLeft: size * 0.25 }}>✔</span>}</div>
        <div style={{ fontSize: size * 0.85, opacity: 0.7 }}>{a.handle ? `@${a.handle.replace(/^@/, "")}` : "@seuperfil"}</div>
      </div>
    </div>
  );
}

export const SlideView = forwardRef<HTMLDivElement, Props>(function SlideView(
  { slide, data, format, width, editable, selectedId, onSelect, onBeginChange, onChangeLayer },
  ref,
) {
  const H = heightOf(format);
  const scale = width / BASE_W;
  const [editingId, setEditingId] = useState<string | null>(null);
  const drag = useRef<{ id: string; mode: "move" | "resize"; sx: number; sy: number; layer: CarouselLayer } | null>(null);

  function down(e: RPointerEvent, layer: CarouselLayer, mode: "move" | "resize") {
    if (!editable || editingId === layer.id) return;
    e.stopPropagation();
    onSelect?.(layer.id);
    onBeginChange?.();
    drag.current = { id: layer.id, mode, sx: e.clientX, sy: e.clientY, layer };
    (e.target as Element).setPointerCapture(e.pointerId);
  }

  function move(e: RPointerEvent) {
    const d = drag.current;
    if (!d) return;
    const dx = ((e.clientX - d.sx) / scale / BASE_W) * 100;
    const dy = ((e.clientY - d.sy) / scale / H) * 100;
    const r = (n: number) => Math.round(n * 10) / 10;
    if (d.mode === "move") onChangeLayer?.(d.id, { x: r(d.layer.x + dx), y: r(d.layer.y + dy) });
    else onChangeLayer?.(d.id, { w: r(Math.max(4, d.layer.w + dx)), h: r(Math.max(3, d.layer.h + dy)) });
  }

  const up = () => { drag.current = null; };

  const layerStyle = (l: CarouselLayer): CSSProperties => ({
    position: "absolute",
    left: `${l.x}%`,
    top: `${l.y}%`,
    width: `${l.w}%`,
    height: `${l.h}%`,
    transform: l.rotation ? `rotate(${l.rotation}deg)` : undefined,
    opacity: l.opacity,
    cursor: editable ? (editingId === l.id ? "text" : "move") : undefined,
    outline: editable && selectedId === l.id ? `${2 / scale}px solid #6d5efc` : undefined,
    outlineOffset: editable && selectedId === l.id ? `${4 / scale}px` : undefined,
    touchAction: editable ? "none" : undefined,
  });

  return (
    <div style={{ width, height: (width * H) / BASE_W, position: "relative", overflow: "hidden", flexShrink: 0 }} onPointerDown={() => editable && onSelect?.(null)}>
      <div
        ref={ref}
        style={{ width: BASE_W, height: H, position: "absolute", top: 0, left: 0, transform: `scale(${scale})`, transformOrigin: "top left", background: slide.bg.color, overflow: "hidden" }}
      >
        {slide.bg.image && (
          <img
            src={slide.bg.image}
            alt=""
            crossOrigin="anonymous"
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: `${slide.bg.x}% ${slide.bg.y}%`, transform: `scale(${slide.bg.zoom})`, transformOrigin: `${slide.bg.x}% ${slide.bg.y}%` }}
          />
        )}
        {slide.bg.image && slide.bg.overlay > 0 && (
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(to bottom, transparent 0%, ${slide.bg.overlayColor} 100%)`, opacity: Math.min(1, slide.bg.overlay * 1.4) }} />
        )}
        {slide.bg.image && slide.bg.overlay > 0 && <div style={{ position: "absolute", inset: 0, background: slide.bg.overlayColor, opacity: slide.bg.overlay * 0.6 }} />}

        {slide.layers.map((l) => {
          if (l.type === "author" && (!data.author.show)) return null;
          const common = {
            style: layerStyle(l),
            onPointerDown: (e: RPointerEvent) => down(e, l, "move"),
            onPointerMove: move,
            onPointerUp: up,
          };
          const handle = editable && selectedId === l.id && editingId !== l.id && (
            <span
              onPointerDown={(e) => down(e, l, "resize")}
              onPointerMove={move}
              onPointerUp={up}
              style={{ position: "absolute", right: -10 / scale, bottom: -10 / scale, width: 20 / scale, height: 20 / scale, background: "#6d5efc", border: `${2 / scale}px solid #fff`, borderRadius: 4 / scale, cursor: "nwse-resize" }}
            />
          );

          if (l.type === "shape") return <div key={l.id} {...common}><div style={{ width: "100%", height: "100%", background: l.fill, borderRadius: l.radius }} />{handle}</div>;

          if (l.type === "image") {
            return (
              <div key={l.id} {...common}>
                {l.src ? (
                  <img src={l.src} alt="" crossOrigin="anonymous" draggable={false} style={{ width: "100%", height: "100%", objectFit: l.fit ?? "cover", borderRadius: l.radius, transform: l.zoom && l.zoom !== 1 ? `scale(${l.zoom})` : undefined }} />
                ) : (
                  <div style={{ width: "100%", height: "100%", borderRadius: l.radius, background: "#e5e7eb", border: editable ? "6px dashed #9ca3af" : undefined, display: "flex", alignItems: "center", justifyContent: "center", color: "#6b7280", gap: 16, fontSize: 36, fontFamily: "Inter" }}>
                    {editable && <><ImagePlus size={56} /> Adicione uma imagem</>}
                  </div>
                )}
                {handle}
              </div>
            );
          }

          if (l.type === "author") return <div key={l.id} {...common}><AuthorBlock layer={l} data={data} />{handle}</div>;

          const editing = editingId === l.id;
          return (
            <div key={l.id} {...common} onDoubleClick={() => editable && setEditingId(l.id)}>
              <FitText
                layer={l}
                editing={editing}
                onCommit={(text) => { onBeginChange?.(); onChangeLayer?.(l.id, { text }); setEditingId(null); }}
              />
              {handle}
            </div>
          );
        })}
      </div>
    </div>
  );
});

// Texto que diminui sozinho até caber na caixa (como no Canva). Durante a edição usa o tamanho cheio.
function FitText({ layer: l, editing, onCommit }: { layer: CarouselLayer; editing: boolean; onCommit: (text: string) => void }) {
  const el = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(1);

  useLayoutEffect(() => {
    const node = el.current;
    const box = node?.parentElement;
    if (!node || !box || editing) return;
    const measure = () => {
      let f = 1;
      node.style.fontSize = `${l.size}px`;
      while (f > 0.3 && node.scrollHeight > box.clientHeight + 2) {
        f *= 0.93;
        node.style.fontSize = `${(l.size ?? 48) * f}px`;
      }
      setFit(f);
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => {});
  }, [l.text, l.size, l.w, l.h, l.font, l.weight, l.lineHeight, l.uppercase, editing]);

  // Ao entrar na edição: foco e texto todo selecionado
  useEffect(() => {
    if (!editing || !el.current) return;
    el.current.focus();
    document.getSelection()?.selectAllChildren(el.current);
  }, [editing]);

  return (
    <div
      ref={el}
      contentEditable={editing}
      suppressContentEditableWarning
      onBlur={(e) => { if (editing) onCommit(e.currentTarget.innerText); }}
      onKeyDown={(e) => { if (e.key === "Escape") (e.currentTarget as HTMLElement).blur(); }}
      style={{
        fontFamily: `"${l.font ?? "Inter"}", sans-serif`,
        fontSize: (l.size ?? 48) * (editing ? 1 : fit),
        fontWeight: l.weight,
        fontStyle: l.italic ? "italic" : undefined,
        textTransform: l.uppercase ? "uppercase" : undefined,
        color: l.color,
        textAlign: l.align,
        lineHeight: l.lineHeight ?? 1.2,
        whiteSpace: "pre-wrap",
        wordBreak: "break-word",
        textShadow: l.shadow ? "0 4px 28px rgba(0,0,0,.65), 0 2px 6px rgba(0,0,0,.5)" : undefined,
        background: l.bg,
        borderRadius: l.radius,
        padding: l.bg ? "0.3em 0.5em" : undefined,
        outline: "none",
        minHeight: "1em",
      }}
    >
      {l.text}
    </div>
  );
}
