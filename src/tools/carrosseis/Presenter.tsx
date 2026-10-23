import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, StickyNote, X } from "lucide-react";
import type { CarouselData, CarouselFormat, CarouselSlide } from "../../lib/types";
import { cn } from "../../lib/utils";
import { SlideView } from "./SlideView";
import { BASE_W, heightOf } from "./templates";

// Modo Apresentar: tela cheia, setas/espaço/clique avançam, N mostra as notas, Esc sai
export function Presenter({ slides, data, format, start, onClose }: {
  slides: CarouselSlide[];
  data: CarouselData;
  format: CarouselFormat;
  start: number;
  onClose: (index: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(start);
  const [notes, setNotes] = useState(false);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const index = useRef(start);
  index.current = i;
  // O editor redesenha com frequência (relógio do "Salvo há..."); a tela cheia não pode depender disso
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    box.current?.requestFullscreen?.().catch(() => {});
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    const onFs = () => { if (!document.fullscreenElement) close.current(index.current); };
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); setI((x) => Math.min(slides.length - 1, x + 1)); }
      if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
      if (e.key.toLowerCase() === "n") setNotes((v) => !v);
      if (e.key === "Home") setI(0);
      if (e.key === "End") setI(slides.length - 1);
      if (e.key === "Escape") close.current(index.current);
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [slides.length]);

  const H = heightOf(format);
  const notesH = notes ? Math.min(220, size.h * 0.28) : 0;
  const width = Math.min(size.w, ((size.h - notesH) * BASE_W) / H);
  const slide = slides[i];

  return (
    <div ref={box} className="fixed inset-0 z-[60] flex flex-col bg-black text-white" role="dialog" aria-label="Apresentação">
      <div className="flex flex-1 items-center justify-center overflow-hidden" onClick={() => setI((x) => Math.min(slides.length - 1, x + 1))}>
        {slide && <SlideView slide={slide} data={data} format={format} width={width} />}
      </div>
      {notes && (
        <div className="scroll-thin overflow-y-auto border-t border-white/10 bg-zinc-950 px-6 py-4 text-base leading-relaxed" style={{ height: notesH }}>
          <p className="mb-1 text-xs font-semibold tracking-wider text-white/50 uppercase">Notas · slide {i + 1}</p>
          {slide?.notes?.trim() || <span className="text-white/40">Sem notas neste slide.</span>}
        </div>
      )}
      <div className="group absolute inset-x-0 bottom-0 flex justify-center p-4" style={{ bottom: notesH }}>
        <div className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-sm opacity-30 backdrop-blur transition group-hover:opacity-100">
          <button onClick={() => setI((x) => Math.max(0, x - 1))} className="rounded-full p-1.5 hover:bg-white/20" aria-label="Slide anterior"><ChevronLeft className="size-4" /></button>
          <span className="w-16 text-center tabular-nums">{i + 1} / {slides.length}</span>
          <button onClick={() => setI((x) => Math.min(slides.length - 1, x + 1))} className="rounded-full p-1.5 hover:bg-white/20" aria-label="Próximo slide"><ChevronRight className="size-4" /></button>
          <button onClick={() => setNotes((v) => !v)} className={cn("rounded-full p-1.5 hover:bg-white/20", notes && "bg-white/20")} aria-label="Notas (N)" title="Notas (N)"><StickyNote className="size-4" /></button>
          <button onClick={() => close.current(index.current)} className="rounded-full p-1.5 hover:bg-white/20" aria-label="Sair (Esc)" title="Sair (Esc)"><X className="size-4" /></button>
        </div>
      </div>
    </div>
  );
}
