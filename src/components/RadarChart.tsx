import { useEffect, useMemo, useRef, useState } from "react";
import type { RadarSeries } from "../lib/radar";
import { cn } from "../lib/utils";

// Gráfico de linhas do radar (seção 6), desenhado no padrão do Lança: eixos e grade finos, linhas em grafite,
// a oferta em foco no laranja de sinal. Nenhum texto importante fica só no desenho: a tabela ao lado é a
// alternativa acessível (seção 12.7) e o cursor mostra os números em HTML.

const H = 300;
const PAD = { top: 16, right: 16, bottom: 28, left: 44 };

function niceMax(v: number) {
  if (v <= 5) return 5;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const short = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export function RadarChart({ series, focus, onFocus, label }: {
  series: RadarSeries;
  focus: string | null;
  onFocus: (key: string | null) => void;
  label: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(720);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { dates, lines } = series;
  const max = useMemo(() => niceMax(Math.max(1, ...lines.flatMap((l) => l.points.map((p) => p ?? 0)))), [lines]);
  const innerW = w - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (dates.length <= 1 ? innerW / 2 : (i * innerW) / (dates.length - 1));
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelEvery = Math.max(1, Math.ceil(dates.length / Math.max(2, Math.floor(innerW / 64))));

  const path = (points: (number | null)[]) => {
    let d = "";
    let pen = false;
    points.forEach((p, i) => {
      if (p == null) { pen = false; return; }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(p).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dates.length) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const i = dates.length <= 1 ? 0 : Math.round(((px - PAD.left) / innerW) * (dates.length - 1));
    setHover(Math.min(dates.length - 1, Math.max(0, i)));
  }

  const ordered = [...lines].sort((a, b) => Number(a.key === focus) - Number(b.key === focus)); // a linha em foco por cima
  const hoverRows = hover == null ? [] : lines
    .map((l) => ({ key: l.key, oferta: l.oferta, v: l.points[hover] }))
    .filter((r) => r.v != null)
    .sort((a, b) => (b.v ?? 0) - (a.v ?? 0));

  return (
    <div ref={wrap} className="relative w-full select-none">
      <svg
        width={w}
        height={H}
        role="img"
        aria-label={label}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        className="block touch-pan-y"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={w - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="fill-muted font-mono text-[11px]">
              {Math.round(t).toLocaleString("pt-BR")}
            </text>
          </g>
        ))}
        {dates.map((d, i) => (i % labelEvery === 0 || i === dates.length - 1) && (
          <text key={d} x={x(i)} y={H - 8} textAnchor="middle" className="fill-muted font-mono text-[11px]">{short(d)}</text>
        ))}
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="var(--line-strong)" strokeDasharray="3 3" />}
        {ordered.map((l) => {
          const on = l.key === focus;
          return (
            <g key={l.key} onPointerEnter={() => onFocus(l.key)} onPointerLeave={() => onFocus(null)}>
              <path d={path(l.points)} fill="none" stroke={on ? "var(--primary)" : "var(--muted)"} strokeOpacity={focus && !on ? 0.35 : 0.9} strokeWidth={on ? 2.25 : 1.25} strokeLinejoin="round" />
              {/* Área de toque maior, invisível */}
              <path d={path(l.points)} fill="none" stroke="transparent" strokeWidth={12} />
              {l.points.map((p, i) => p != null && (dates.length <= 12 || i === l.points.length - 1 || on) && (
                <rect key={i} x={x(i) - 2} y={y(p) - 2} width={4} height={4} fill={on ? "var(--primary)" : "var(--surface)"} stroke={on ? "var(--primary)" : "var(--muted)"} strokeWidth={1} />
              ))}
            </g>
          );
        })}
      </svg>

      {hover != null && hoverRows.length > 0 && (
        <div
          className="pointer-events-none absolute top-2 z-10 w-60 rounded-[var(--radius-control)] border border-line bg-surface p-2.5 shadow-[var(--shadow-float)]"
          style={{ left: x(hover) > w / 2 ? x(hover) - 252 : x(hover) + 12 }}
        >
          <p className="mb-1.5 font-mono text-xs text-muted">{new Date(`${dates[hover]}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" })}</p>
          <ul className="space-y-0.5">
            {hoverRows.slice(0, 8).map((r) => (
              <li key={r.key} className={cn("flex items-baseline justify-between gap-3 text-sm", r.key === focus && "text-primary-ink")}>
                <span className="truncate">{r.oferta}</span>
                <span className="font-mono tabular">{r.v}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
