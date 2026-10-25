import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_ASSUMPTIONS, type CostAssumptions } from "../lib/offers";

// Premissas da conta de margem (dólar e taxa da plataforma), lembradas neste navegador.
// Só mudam o que o admin vê nas tabelas de margem; não afetam cobrança nenhuma.
const KEY = "hubia-cost-assumptions";
const subs = new Set<() => void>();
let cached: CostAssumptions | null = null;

function read(): CostAssumptions {
  if (cached) return cached;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    cached = { ...DEFAULT_ASSUMPTIONS, ...(v && typeof v === "object" ? v : {}) };
  } catch {
    cached = DEFAULT_ASSUMPTIONS;
  }
  return cached!;
}

export function useCostAssumptions() {
  const value = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, read);
  const set = useCallback((patch: Partial<CostAssumptions>) => {
    cached = { ...read(), ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(cached)); } catch { /* sem armazenamento */ }
    subs.forEach((cb) => cb());
  }, []);
  return [value, set] as const;
}
