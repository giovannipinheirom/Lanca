import { useCallback, useSyncExternalStore } from "react";
import { MODELS, type ToolMeta } from "../lib/catalog";

// Modelo de IA escolhido na barra superior, lembrado por tipo (imagem, texto, vídeo).
// As ferramentas leem daqui o modelo a usar na geração.
type Kind = ToolMeta["modelKind"];
const KEY = (k: Kind) => `hubia-model-${k}`;
const subs = new Set<() => void>();

function read(kind: Kind) {
  try {
    const v = localStorage.getItem(KEY(kind));
    if (v && MODELS[kind].some((m) => m.id === v)) return v;
  } catch { /* sem armazenamento */ }
  return MODELS[kind][0].id;
}

export function useModel(kind: Kind) {
  const value = useSyncExternalStore(
    (cb) => { subs.add(cb); return () => subs.delete(cb); },
    () => read(kind),
  );
  const set = useCallback((id: string) => {
    try { localStorage.setItem(KEY(kind), id); } catch { /* sem armazenamento */ }
    subs.forEach((cb) => cb());
  }, [kind]);
  return [value, set] as const;
}
