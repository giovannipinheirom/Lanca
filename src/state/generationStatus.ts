import { useSyncExternalStore } from "react";

// Quantas gerações de IA estão em andamento agora. O envoltório do Backend (lib/backend/index.ts) conta;
// o layout mostra no título da aba ("Gerando 2 · Lança"), para quem trocou de aba enquanto espera (seção 13.3).
let pending = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function trackGeneration<T>(p: Promise<T>): Promise<T> {
  pending++;
  emit();
  return p.finally(() => { pending = Math.max(0, pending - 1); emit(); });
}

export function usePendingGenerations() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => pending,
    () => 0,
  );
}
