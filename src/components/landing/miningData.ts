// Gráfico da mineração (a primeira cena do vídeo da landing): as ofertas subindo leitura a leitura, com a
// varredura, as etiquetas e a linha que lidera em destaque. Ilustrativo. Usado no vídeo (ProductFilm) e no
// herói da landing (HeroRadar), para os dois serem o mesmo desenho.

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const ease = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
export const seg = (p: number, a: number, b: number) => ease((p - a) / (b - a));

export const M_DATES = ["13/10", "16/10", "20/10", "23/10", "27/10", "30/10", "03/11", "06/11"];
export const M_SERIES: { name: string; pts: number[]; lead?: boolean; nova?: boolean; falling?: boolean }[] = [
  { name: "Calendário escolar", pts: [8, 12, 19, 27, 41, 58, 79, 100], lead: true },
  { name: "Doces sem forno", pts: [30, 34, 37, 45, 48, 52, 57, 61] },
  { name: "Estudo bíblico", pts: [0, 0, 0, 0, 4, 11, 22, 36], nova: true },
  { name: "Kit de Natal", pts: [2, 3, 5, 9, 13, 18, 22, 27] },
  { name: "Planilha financeira", pts: [18, 19, 21, 20, 22, 23, 22, 21] },
  { name: "Dieta low carb", pts: [44, 41, 36, 31, 25, 19, 14, 9], falling: true },
];
export const CW = 730; // largura útil do gráfico (SVG), sobra espaço à direita para as etiquetas
export const CH = 360; // altura útil
export const CX0 = 40;
export const CY0 = 24;
const MAXV = 110;
export const mx = (k: number) => CX0 + (k / (M_DATES.length - 1)) * CW;
export const my = (v: number) => CY0 + CH - (v / MAXV) * CH;
/** Ponta de uma série no instante r (0 a 1 do eixo): posição e valor interpolados. */
export function headAt(pts: number[], r: number) {
  const f = clamp01(r) * (pts.length - 1);
  const k = Math.min(pts.length - 2, Math.floor(f));
  const v = pts[k] + (pts[k + 1] - pts[k]) * (f - k);
  return { x: CX0 + (f / (pts.length - 1)) * CW, y: my(v), v };
}
// Onde o gráfico fica na tela virtual (para a câmera mirar a ponta da linha que lidera)
export const CHART_LEFT = 284;
export const CHART_TOP = 214;
export const mineReveal = (p: number) => seg(p, 0.06, 0.78);

/** Câmera da abertura: aproxima na ponta da linha que lidera enquanto ela sobe, depois abre de novo. */
export function mineCamera(p: number, shift = 0) {
  const h = headAt(M_SERIES[0].pts, mineReveal(p));
  const z = 1 + 0.95 * seg(p, 0.08, 0.42) - 0.95 * seg(p, 0.8, 0.97);
  return { transformOrigin: `${CHART_LEFT - shift + h.x}px ${CHART_TOP + h.y}px`, transform: `scale(${z.toFixed(4)})` };
}


