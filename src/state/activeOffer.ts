import { useSyncExternalStore } from "react";

// Oferta ativa (F3): quando uma ferramenta é aberta de dentro de uma oferta (?oferta=<id>), toda geração feita ali
// vai com offer_id e com a hipótese declarada. O envoltório em lib/backend/index.ts lê este estado; as telas das
// ferramentas não precisam saber de nada.

export interface ActiveOffer {
  id: string;
  nome: string;
  hypothesisId: string | null;
  hypothesisText: string | null;
}

let current: ActiveOffer | null = null;
const listeners = new Set<() => void>();

export function setActiveOffer(next: ActiveOffer | null) {
  current = next;
  listeners.forEach((l) => l());
}

export const getActiveOffer = () => current;

export function useActiveOffer() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => current,
    () => null,
  );
}
