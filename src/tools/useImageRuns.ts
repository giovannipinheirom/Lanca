import { useCallback, useRef, useState } from "react";
import { GenerationError, type Generation } from "../lib/types";

// Fila simples (uma imagem por vez) usada por Thumbnails e Fotos Pro.
// Erros de conta (sem créditos, sem acesso, sem chave) param o restante da fila.

export interface RunItem {
  key: string;
  status: "queued" | "running" | "done" | "error";
  generation?: Generation;
  error?: string;
}

const BLOCKING = ["NO_CREDITS", "TOOL_LOCKED", "USER_BLOCKED", "MISSING_USER_KEY", "MISSING_PLATFORM_KEY"];

export function useImageRuns(onGenerated: () => void) {
  const [items, setItems] = useState<RunItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState<{ message: string; code?: string } | null>(null);
  const cancelled = useRef(false);

  const update = useCallback((key: string, patch: Partial<RunItem>) => {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }, []);

  const run = useCallback(async (count: number, generate: (index: number) => Promise<Generation>) => {
    const keys: string[] = Array.from({ length: count }, () => crypto.randomUUID());
    setItems((list) => [...keys.map((key) => ({ key, status: "queued" as const })), ...list]);
    setBusy(true);
    setBlocked(null);
    cancelled.current = false;
    for (let i = 0; i < keys.length; i++) {
      if (cancelled.current) {
        setItems((list) => list.filter((it) => !keys.slice(i).includes(it.key)));
        break;
      }
      update(keys[i], { status: "running" });
      try {
        const generation = await generate(i);
        update(keys[i], { status: "done", generation });
        onGenerated();
      } catch (e) {
        const message = e instanceof Error ? e.message : "Falha ao gerar";
        const code = e instanceof GenerationError ? e.code : undefined;
        if (code && BLOCKING.includes(code)) {
          setBlocked({ message, code });
          setItems((list) => list.filter((it) => !keys.slice(i).includes(it.key)));
          break;
        }
        update(keys[i], { status: "error", error: message });
      }
    }
    setBusy(false);
  }, [update, onGenerated]);

  const stop = useCallback(() => { cancelled.current = true; }, []);
  const remove = useCallback((key: string) => setItems((list) => list.filter((i) => i.key !== key)), []);
  const clear = useCallback(() => { setItems([]); setBlocked(null); }, []);

  return { items, busy, blocked, run, stop, update, remove, clear };
}
