import type { CSSProperties } from "react";

/** Nome de View Transition da oferta: o título do card e o da página são o mesmo objeto (seção 13.2-1). */
export const offerVt = (id: string) => ({ viewTransitionName: `offer-${id}` }) as CSSProperties;
