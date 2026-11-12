import { useEffect, useState } from "react";

// Visual do topo da landing (briefing de 12/11/2026, §7): o gráfico do radar animando leitura a leitura, cada
// linha é uma oferta e cada ponto, uma mineração (segunda e quinta). Ilustrativo e avisado. Com "menos
// movimento", aparece completo e parado.

const DATES = ["13/10", "16/10", "20/10", "23/10", "27/10", "30/10", "03/11", "06/11"];
const SERIES: { name: string; pts: number[]; lead?: boolean; falling?: boolean }[] = [
  { name: "Calendário escolar", pts: [8, 12, 19, 27, 41, 58, 79, 100], lead: true },
  { name: "Doces sem forno", pts: [30, 34, 37, 45, 48, 52, 57, 61] },
  { name: "Estudo bíblico", pts: [0, 0, 0, 0, 4, 11, 22, 36] },
  { name: "Kit de Natal", pts: [2, 3, 5, 9, 13, 18, 22, 27] },
  { name: "Dieta low carb", pts: [44, 41, 36, 31, 25, 19, 14, 9], falling: true },
];
const W = 640;
const H = 300;
const X0 = 8;
const Y0 = 14;
const CW = 430; // sobra espaço à direita para os nomes
const CH = 250;
const MAX = 110;
const x = (k: number) => X0 + (k / (DATES.length - 1)) * CW;
const y = (v: number) => Y0 + CH - (v / MAX) * CH;

export function HeroRadar({ reduced }: { reduced: boolean }) {
  // Quantas leituras já apareceram (anda uma por vez e recomeça)
  const [n, setN] = useState(reduced ? DATES.length : 1);
  useEffect(() => {
    if (reduced) { setN(DATES.length); return; }
    const id = window.setInterval(() => setN((v) => (v >= DATES.length + 3 ? 1 : v + 1)), 650);
    return () => window.clearInterval(id);
  }, [reduced]);
  const shown = Math.min(n, DATES.length);

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Gráfico ilustrativo: anúncios ativos por leitura de cinco ofertas; o calendário escolar sobe a cada leitura e a dieta low carb cai.">
        {[0, 25, 50, 75, 100].map((v) => <line key={v} x1={X0} x2={X0 + CW} y1={y(v)} y2={y(v)} stroke="var(--line)" />)}
        {DATES.map((d, k) => (
          <text key={d} x={x(k)} y={H - 6} textAnchor="middle" className="fill-[var(--muted)] text-[13px]" opacity={k < shown ? 1 : 0.35}>{d}</text>
        ))}
        {SERIES.map((s) => {
          const pts = s.pts.slice(0, shown).map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
          const lastK = shown - 1;
          const color = s.lead ? "var(--primary)" : "var(--fg)";
          return (
            <g key={s.name} opacity={s.lead ? 1 : 0.38}>
              <polyline points={pts} fill="none" stroke={color} strokeWidth={s.lead ? 3 : 1.6} strokeLinejoin="round" strokeLinecap="round" style={{ transition: "all 300ms cubic-bezier(0.28,0.11,0.32,1)" }} />
              <circle cx={x(lastK)} cy={y(s.pts[lastK])} r={s.lead ? 5 : 3} fill={color} />
              {shown === DATES.length && (
                <text x={x(lastK) + 10} y={y(s.pts[lastK]) + 4} className="text-[16px]" fill={s.lead ? "var(--primary)" : "var(--muted)"} fontWeight={s.lead ? 600 : 400}>
                  {s.name}{s.lead ? " ↑" : s.falling ? " ↓" : ""}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-center text-xs text-muted">Ilustrativo: anúncios ativos por leitura, segunda e quinta.</figcaption>
    </figure>
  );
}
