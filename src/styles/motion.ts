import { useSyncExternalStore } from "react";

// Gramática de movimento do Lança (seção 12.5 do plano). Os mesmos valores existem como variáveis CSS
// em src/index.css (--dur-*, --ease-*-lanca); use estes no JavaScript (Motion, GSAP) e aqueles no CSS.

/** Durações em segundos (Motion/GSAP usam segundos). */
export const DUR = {
  fast: 0.12, // hover, foco, troca de estado
  ui: 0.16, // padrão da interface
  slow: 0.2, // painéis, menus, modais
  ceremony: 0.6, // cerimônia do portão (uma vez só)
  story: 0.6, // narrativa da landing: 0.4 a 0.9, sempre ligada ao scroll
} as const;

/** Curvas próprias (sem o ease-in-out padrão). */
export const EASE = {
  out: [0.2, 0.8, 0.1, 1] as [number, number, number, number],
  inOut: [0.6, 0, 0.15, 1] as [number, number, number, number],
} as const;

/** Transição padrão de interface para o Motion. Molas só em arrastar e soltar. */
export const uiTransition = { duration: DUR.ui, ease: EASE.out };
export const panelTransition = { duration: DUR.slow, ease: EASE.out };

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(cb: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const read = () => (typeof window !== "undefined" && !!window.matchMedia?.(QUERY).matches);

/**
 * true quando a pessoa pediu menos movimento no sistema (WCAG 2.3.3).
 * Todo componente animado consulta este hook: sem movimento, mostra o estado final direto
 * (cenas 3D viram o quadro estático; timelines do GSAP usam gsap.matchMedia()).
 */
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, read, () => false);
}

/** Versão fora de componentes (ex.: handlers de ponteiro). */
export const prefersReducedMotion = read;
