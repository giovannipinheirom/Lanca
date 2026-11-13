import { cn } from "../../lib/utils";
import { CH, CW, CX0, CY0, headAt, M_DATES, M_SERIES, mineReveal, mx, my } from "./miningData";

// Cartão do gráfico da mineração (primeira cena do vídeo e herói da landing); dados e câmera em miningData.ts.
/** O cartão do gráfico no instante p (0 a 1 da animação). */
export function MiningChartCard({ p, className }: { p: number; className?: string }) {
  const r = mineReveal(p);
  const clipW = CX0 + r * CW;
  const heads = M_SERIES.map((s) => ({ s, h: headAt(s.pts, r) }));
  // Etiquetas sem se sobrepor: ordena pela altura e afasta no mínimo 26 px
  const sorted = [...heads].sort((a, b) => a.h.y - b.h.y);
  let lastY = -Infinity;
  const labelY = new Map<string, number>();
  for (const it of sorted) { const y = Math.max(it.h.y, lastY + 26); labelY.set(it.s.name, y); lastY = y; }
  const leadPath = M_SERIES[0].pts.map((v, k) => `${k ? "L" : "M"}${mx(k)},${my(v)}`).join(" ");
  const pulse = (p * 6) % 1;
  const reading = Math.min(M_DATES.length, 1 + Math.floor(r * (M_DATES.length - 1) + 0.001));
  return (
      <div className={cn("rounded-2xl border border-line bg-surface p-6", className)}>
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-sm font-medium">Anúncios ativos por mineração</p>
          <p className="font-mono text-xs text-muted">leitura {String(reading).padStart(2, "0")} de {M_DATES.length} · {M_DATES[reading - 1]}</p>
        </div>
        <svg width={CX0 + CW + 150} height={CY0 + CH + 34} className="block overflow-visible">
          <defs>
            <linearGradient id="film-lead" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--fg)" stopOpacity="0.16" />
              <stop offset="1" stopColor="var(--fg)" stopOpacity="0" />
            </linearGradient>
            <clipPath id="film-reveal"><rect x="0" y="0" width={clipW} height={CY0 + CH + 4} /></clipPath>
          </defs>
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1={CX0} x2={CX0 + CW} y1={my(v)} y2={my(v)} stroke="var(--line)" strokeDasharray="2 6" />
              <text x={CX0 - 10} y={my(v) + 4} textAnchor="end" className="fill-muted font-mono text-[11px]">{v}</text>
            </g>
          ))}
          {M_DATES.map((d, k) => (
            <text key={d} x={mx(k)} y={CY0 + CH + 24} textAnchor="middle" className={cn("font-mono text-[11px]", k < reading ? "fill-fg" : "fill-muted")}>{d}</text>
          ))}
          <g clipPath="url(#film-reveal)">
            <path d={`${leadPath} L${mx(M_DATES.length - 1)},${CY0 + CH} L${CX0},${CY0 + CH} Z`} fill="url(#film-lead)" />
            {M_SERIES.map((s) => (
              <polyline
                key={s.name}
                points={s.pts.map((v, k) => `${mx(k)},${my(v)}`).join(" ")}
                fill="none"
                stroke="var(--fg)"
                strokeOpacity={s.lead ? 1 : s.falling ? 0.35 : 0.5}
                strokeWidth={s.lead ? 3.5 : 2}
                strokeDasharray={s.falling ? "6 6" : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </g>
          {/* Linha de varredura: a mineração do momento */}
          <line x1={clipW} x2={clipW} y1={CY0 - 6} y2={CY0 + CH} stroke="var(--fg)" strokeOpacity="0.25" />
          {heads.map(({ s, h }) => (
            <g key={s.name} opacity={s.nova && h.v < 0.5 ? 0 : 1}>
              {s.lead && <circle cx={h.x} cy={h.y} r={6 + pulse * 14} fill="none" stroke="var(--fg)" strokeOpacity={0.5 * (1 - pulse)} />}
              <circle cx={h.x} cy={h.y} r={s.lead ? 6 : 4} fill={s.lead ? "var(--fg)" : "var(--bg)"} stroke="var(--fg)" strokeWidth="2" />
              <line x1={h.x + 8} x2={h.x + 18} y1={h.y} y2={labelY.get(s.name)!} stroke="var(--line-strong)" />
              <foreignObject x={h.x + 20} y={labelY.get(s.name)! - 12} width="190" height="24">
                <div className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] whitespace-nowrap", s.lead ? "border-fg bg-fg text-bg" : "border-line bg-bg text-fg")}>
                  <span className="font-medium">{s.name}</span>
                  <span className="font-mono tabular">{Math.round(h.v)}</span>
                  {s.nova && <span className="font-mono opacity-70">nova</span>}
                  {s.falling && <span className="font-mono opacity-70">caindo</span>}
                </div>
              </foreignObject>
            </g>
          ))}
        </svg>
      </div>
  );
}
