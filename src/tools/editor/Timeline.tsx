import { useRef, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { AudioLines, Film, Type } from "lucide-react";
import {
  clipLen, clipStarts, dropIndex, moveClip, moveTimed, projectLen, snap, snapPoints, trimAudio, trimClip, trimText,
  type Media, type Project,
} from "./model";
import { cn } from "../../lib/utils";

// Linha do tempo do editor: régua, cursor e três faixas (texto, vídeo, áudio). Arrastar move; as bordas aparam;
// tudo encaixa no começo/fim dos vizinhos e no cursor. Durante o arrasto o projeto muda sem entrar no histórico;
// o histórico guarda um passo só por arrasto (onBegin).

const GUTTER = 92;
const ROW = { text: 44, video: 64, audio: 44 };

type Mode = "move" | "start" | "end";

interface Props {
  project: Project;
  media: Map<string, Media>;
  t: number;
  pps: number; // pixels por segundo
  selected: string | null;
  onSeek: (t: number) => void;
  onSelect: (id: string | null) => void;
  onBegin: () => void; // antes de um arrasto: guarda o estado para desfazer
  onLive: (p: Project) => void; // durante o arrasto
}

export function Timeline({ project, media, t, pps, selected, onSeek, onSelect, onBegin, onLive }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const total = Math.max(projectLen(project), 5);
  const width = total * pps + 240;
  const starts = clipStarts(project);
  // Textos que se sobrepõem no tempo vão para linhas diferentes da faixa de texto
  const lane = new Map<string, number>();
  const laneEnds: number[] = [];
  for (const it of [...project.texts].sort((a, b) => a.start - b.start)) {
    let l = laneEnds.findIndex((end) => end <= it.start + 1e-6);
    if (l < 0) { l = laneEnds.length; laneEnds.push(0); }
    laneEnds[l] = it.start + it.duration;
    lane.set(it.id, l);
  }
  const textH = 12 + Math.max(1, laneEnds.length) * 32;

  function timeAt(e: { clientX: number }) {
    const el = scroller.current!;
    const r = el.getBoundingClientRect();
    return Math.max(0, (e.clientX - r.left + el.scrollLeft - GUTTER) / pps);
  }

  // Arrastar o cursor pela régua ou por uma área vazia
  function scrub(e: RPointerEvent) {
    if (e.button !== 0) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    onSeek(timeAt(e));
    const move = (ev: PointerEvent) => onSeek(timeAt(ev));
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function drag(e: RPointerEvent, id: string, kind: "clip" | "text" | "audio", mode: Mode) {
    if (e.button !== 0) return;
    e.stopPropagation();
    onSelect(id);
    onBegin();
    const base = project;
    const x0 = e.clientX;
    const tol = 8 / pps;
    const pts = [...snapPoints(base, id), t];
    const move = (ev: PointerEvent) => {
      const d = (ev.clientX - x0) / pps;
      if (kind === "clip") {
        const c = base.clips.find((x) => x.id === id)!;
        const m = media.get(c.mediaId);
        if (mode === "move") {
          const i = base.clips.indexOf(c);
          onLive(moveClip(base, id, dropIndex(base, id, starts[i] + clipLen(c) / 2 + d)));
        } else onLive(trimClip(base, id, mode, d, m?.kind === "image" ? 0 : m?.duration ?? 0));
      } else if (kind === "text") {
        const it = base.texts.find((x) => x.id === id)!;
        if (mode === "move") {
          let s = it.start + d;
          const sEnd = snap(s + it.duration, pts, tol);
          s = sEnd !== s + it.duration ? sEnd - it.duration : snap(s, pts, tol);
          onLive(moveTimed(base, id, s));
        } else {
          const edge = mode === "start" ? it.start + d : it.start + it.duration + d;
          const snapped = snap(edge, pts, tol);
          onLive(trimText(base, id, mode, d + (snapped - edge)));
        }
      } else {
        const a = base.audio.find((x) => x.id === id)!;
        const len = media.get(a.mediaId)?.duration ?? a.out;
        if (mode === "move") onLive(moveTimed(base, id, snap(a.start + d, pts, tol)));
        else onLive(trimAudio(base, id, mode, d, len));
      }
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const step = pps >= 90 ? 0.5 : pps >= 35 ? 1 : pps >= 15 ? 2 : 5;
  const label = pps >= 35 ? (pps >= 90 ? 1 : 2) : step * 2;
  const ticks: number[] = [];
  for (let s = 0; s <= total + 4; s += step) ticks.push(Math.round(s * 100) / 100);

  const Handles = ({ id, kind }: { id: string; kind: "clip" | "text" | "audio" }) => (
    <>
      <span onPointerDown={(e) => drag(e, id, kind, "start")} className="absolute inset-y-0 left-0 z-10 w-2.5 cursor-ew-resize rounded-l-[inherit] bg-fg/0 group-hover:bg-fg/25" />
      <span onPointerDown={(e) => drag(e, id, kind, "end")} className="absolute inset-y-0 right-0 z-10 w-2.5 cursor-ew-resize rounded-r-[inherit] bg-fg/0 group-hover:bg-fg/25" />
    </>
  );

  const Row = ({ h, icon, label: name, children }: { h: number; icon: ReactNode; label: string; children: ReactNode }) => (
    <div className="relative flex border-b border-line" style={{ height: h }}>
      <div className="sticky left-0 z-20 flex w-[92px] shrink-0 items-center gap-1.5 border-r border-line bg-surface px-3 text-xs text-muted">{icon}{name}</div>
      <div className="relative flex-1" onPointerDown={(e) => { onSelect(null); scrub(e); }}>{children}</div>
    </div>
  );

  return (
    <div ref={scroller} className="relative overflow-x-auto overflow-y-hidden rounded-2xl border border-line bg-surface select-none [scrollbar-width:thin]">
      <div className="relative" style={{ width: width + GUTTER }}>
        {/* Régua */}
        <div className="relative flex h-7 border-b border-line">
          <div className="sticky left-0 z-20 w-[92px] shrink-0 border-r border-line bg-surface" />
          <div className="relative flex-1 cursor-pointer" onPointerDown={scrub}>
            {ticks.map((s) => (
              <span key={s} className="absolute bottom-0" style={{ left: s * pps }}>
                <span className={cn("block w-px bg-line-strong", s % label === 0 ? "h-3" : "h-1.5")} />
                {s % label === 0 && <span className="absolute bottom-3 left-1 font-mono text-[10px] text-muted tabular">{s}s</span>}
              </span>
            ))}
          </div>
        </div>

        <Row h={Math.max(ROW.text, textH)} icon={<Type className="size-3.5" />} label="Texto">
          {project.texts.map((it) => (
            <div
              key={it.id}
              onPointerDown={(e) => drag(e, it.id, "text", "move")}
              className={cn("group absolute h-7 cursor-grab overflow-hidden rounded-lg border px-2.5 text-xs leading-[26px] font-medium whitespace-nowrap", selected === it.id ? "border-fg bg-fg text-bg" : "border-line-strong bg-bg text-fg")}
              style={{ left: it.start * pps, width: Math.max(14, it.duration * pps), top: 6 + (lane.get(it.id) ?? 0) * 32 }}
              title={it.text}
            >
              {it.text}
              <Handles id={it.id} kind="text" />
            </div>
          ))}
        </Row>

        <Row h={ROW.video} icon={<Film className="size-3.5" />} label="Vídeo">
          {project.clips.map((c, i) => {
            const m = media.get(c.mediaId);
            const w = clipLen(c) * pps;
            return (
              <div
                key={c.id}
                onPointerDown={(e) => drag(e, c.id, "clip", "move")}
                className={cn("group absolute top-1.5 bottom-1.5 cursor-grab overflow-hidden rounded-lg border-2 bg-bg", selected === c.id ? "border-fg" : "border-transparent")}
                style={{ left: starts[i] * pps, width: Math.max(10, w - 2), backgroundImage: m?.thumb ? `url(${m.thumb})` : undefined, backgroundSize: "auto 100%", backgroundRepeat: "repeat-x" }}
                title={m?.name}
              >
                <span className="absolute top-1 left-1.5 max-w-[calc(100%-12px)] truncate rounded-full bg-fg/75 px-1.5 text-[10px] leading-4 text-bg">
                  {c.speed !== 1 ? `${c.speed}x · ` : ""}{m?.name ?? "mídia"}
                </span>
                <Handles id={c.id} kind="clip" />
              </div>
            );
          })}
          {project.clips.length === 0 && <p className="absolute inset-y-0 left-4 flex items-center text-xs text-muted">Arraste vídeos e imagens para cá, ou use "Adicionar" na mídia</p>}
        </Row>

        <Row h={ROW.audio} icon={<AudioLines className="size-3.5" />} label="Áudio">
          {project.audio.map((a) => (
            <div
              key={a.id}
              onPointerDown={(e) => drag(e, a.id, "audio", "move")}
              className={cn("group absolute top-1.5 bottom-1.5 cursor-grab overflow-hidden rounded-lg border px-2.5 text-xs leading-[28px] whitespace-nowrap", selected === a.id ? "border-fg bg-surface-2" : "border-line-strong bg-bg")}
              style={{ left: a.start * pps, width: Math.max(14, (a.out - a.in) * pps), backgroundImage: "repeating-linear-gradient(90deg, color-mix(in oklab, var(--fg) 14%, transparent) 0 2px, transparent 2px 5px)", backgroundSize: "100% 40%", backgroundPosition: "0 75%", backgroundRepeat: "no-repeat" }}
              title={media.get(a.mediaId)?.name}
            >
              {media.get(a.mediaId)?.name}
              <Handles id={a.id} kind="audio" />
            </div>
          ))}
        </Row>

        {/* Cursor de reprodução */}
        <div className="pointer-events-none absolute top-0 bottom-0 z-30" style={{ left: GUTTER + t * pps }}>
          <span className="absolute -top-0 -left-[5px] block size-[11px] rotate-45 rounded-[2px] bg-fg" />
          <span className="absolute top-0 bottom-0 left-0 w-[1.5px] bg-fg" />
        </div>
      </div>
    </div>
  );
}
