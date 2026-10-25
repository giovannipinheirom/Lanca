import { useCallback, useSyncExternalStore } from "react";
import { MODELS, modelProvider, type AiModel, type ToolMeta } from "../lib/catalog";
import type { Provider } from "../lib/types";

// Modelo de IA escolhido na barra superior, lembrado por tipo (imagem, texto, vídeo).
// As ferramentas leem daqui o modelo a usar na geração.
// Só valem modelos de provedores com chave (sem chave da OpenAI, os GPT somem do seletor
// e quem tinha escolhido um GPT volta para o primeiro modelo do Google).
type Kind = ToolMeta["modelKind"];
const KEY = (k: Kind) => `hubia-model-${k}`;
const subs = new Set<() => void>();
let providers: Provider[] = ["google", "openai"];
const cache = new Map<Kind, AiModel[]>();

// Chamado pelo AppProvider quando sabe quais provedores funcionam para o cliente
export function setAvailableProviders(list: Provider[]) {
  if (list.length === 0 || (list.length === providers.length && list.every((p) => providers.includes(p)))) return;
  providers = list;
  cache.clear();
  subs.forEach((cb) => cb());
}

export function availableModels(kind: Kind): AiModel[] {
  let list = cache.get(kind);
  if (!list) {
    const allowed = MODELS[kind].filter((m) => providers.includes(modelProvider(m.id)));
    list = allowed.length ? allowed : MODELS[kind];
    cache.set(kind, list);
  }
  return list;
}

function read(kind: Kind) {
  const list = availableModels(kind);
  try {
    const v = localStorage.getItem(KEY(kind));
    if (v && list.some((m) => m.id === v)) return v;
  } catch { /* sem armazenamento */ }
  return list[0].id;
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

// Lista do seletor, atualizada quando os provedores disponíveis mudam
export function useAvailableModels(kind: Kind) {
  return useSyncExternalStore(
    (cb) => { subs.add(cb); return () => subs.delete(cb); },
    () => availableModels(kind),
  );
}
