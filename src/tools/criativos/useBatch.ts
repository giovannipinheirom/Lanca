import { useCallback, useEffect, useRef, useState } from "react";
import { backend } from "../../lib/backend";
import { kvDelete, kvGet, kvSet } from "../../lib/kvStore";
import { GenerationError, type CreativeRequest, type Generation } from "../../lib/types";

// Fila de geração dos criativos: um item por vez, com pausar, parar e retomar.
// O lote fica salvo no navegador (IndexedDB) para retomar depois de fechar a aba.

export interface CopyPair {
  headline: string;
  subheadline: string;
}

export interface BatchItem {
  key: string;
  copyIndex: number;
  variation: number;
  status: "queued" | "running" | "done" | "error";
  generation?: Generation;
  error?: string;
  editOf?: string; // item gerado pelo "Editar"
}

export type BatchBase = Omit<CreativeRequest, "headline" | "subheadline" | "variation" | "batch_id">;

export interface Batch {
  id: string;
  createdAt: string;
  base: BatchBase;
  copies: CopyPair[];
  items: BatchItem[];
  state: "running" | "paused" | "stopped" | "done";
  interrupted?: boolean;
  stopReason?: string;
  stopCode?: string;
}

const keyFor = (userId: string) => `criativos-batch-${userId}`;
// Erros que valem para o lote inteiro: pausa e espera o usuário resolver
const BLOCKING = ["NO_CREDITS", "TOOL_LOCKED", "USER_BLOCKED", "MISSING_USER_KEY", "MISSING_PLATFORM_KEY"];

export function newBatch(base: BatchBase, copies: CopyPair[], perCopy: number): Batch {
  const items: BatchItem[] = [];
  copies.forEach((_, ci) => {
    for (let v = 0; v < perCopy; v++) {
      items.push({ key: crypto.randomUUID(), copyIndex: ci, variation: ci * perCopy + v, status: "queued" });
    }
  });
  return { id: crypto.randomUUID(), createdAt: new Date().toISOString(), base, copies, items, state: "running" };
}

function request(b: Batch, item: BatchItem): CreativeRequest {
  return {
    ...b.base,
    headline: b.copies[item.copyIndex]?.headline ?? "",
    subheadline: b.copies[item.copyIndex]?.subheadline ?? "",
    variation: item.variation,
    batch_id: b.id,
  };
}

export function useBatch(userId: string, onGenerated: () => void) {
  const [batch, setBatchState] = useState<Batch | null>(null);
  const [loaded, setLoaded] = useState(false);
  const batchRef = useRef<Batch | null>(null);
  const running = useRef(false);
  const key = keyFor(userId);

  const setBatch = useCallback((next: Batch | null | ((b: Batch | null) => Batch | null)) => {
    const value = typeof next === "function" ? next(batchRef.current) : next;
    batchRef.current = value;
    setBatchState(value);
    if (value) kvSet(key, value);
    else kvDelete(key);
  }, [key]);

  // Ao abrir: um lote que estava rodando foi interrompido (aba fechada, recarregada...)
  useEffect(() => {
    kvGet<Batch>(key).then((saved) => {
      if (saved) {
        const pending = saved.items.some((i) => i.status === "queued" || i.status === "running");
        const items = saved.items.map((i) => (i.status === "running" ? { ...i, status: "queued" as const } : i));
        setBatch({
          ...saved,
          items,
          state: pending && saved.state !== "stopped" ? "paused" : saved.state,
          interrupted: pending && saved.state === "running",
        });
      }
      setLoaded(true);
    });
  }, [key, setBatch]);

  const updateItem = useCallback((key: string, patch: Partial<BatchItem>) => {
    setBatch((b) => (b ? { ...b, items: b.items.map((i) => (i.key === key ? { ...i, ...patch } : i)) } : b));
  }, [setBatch]);

  // Motor da fila
  useEffect(() => {
    if (!batch || batch.state !== "running" || running.current) return;
    const next = batch.items.find((i) => i.status === "queued");
    if (!next) {
      setBatch({ ...batch, state: "done" });
      return;
    }
    running.current = true;
    updateItem(next.key, { status: "running", error: undefined });
    backend.generateCreative(request(batch, next))
      .then((generation) => {
        updateItem(next.key, { status: "done", generation });
        onGenerated();
      })
      .catch((e: unknown) => {
        const code = e instanceof GenerationError ? e.code : undefined;
        const message = e instanceof Error ? e.message : "Falha ao gerar";
        if (code && BLOCKING.includes(code)) {
          updateItem(next.key, { status: "queued" });
          setBatch((b) => (b ? { ...b, state: "paused", stopReason: message, stopCode: code } : b));
        } else {
          updateItem(next.key, { status: "error", error: message });
        }
      })
      .finally(() => {
        running.current = false;
        // força o efeito a rodar de novo para pegar o próximo item
        setBatch((b) => (b ? { ...b } : b));
      });
  }, [batch, setBatch, updateItem, onGenerated]);

  const start = useCallback((b: Batch) => setBatch(b), [setBatch]);
  const pause = useCallback(() => setBatch((b) => (b ? { ...b, state: "paused" } : b)), [setBatch]);
  const resume = useCallback(() => setBatch((b) => (b ? { ...b, state: "running", interrupted: false, stopReason: undefined, stopCode: undefined } : b)), [setBatch]);
  // Parar: descarta o que ainda está na fila e mantém o que já ficou pronto
  const stop = useCallback(() => setBatch((b) => (b ? { ...b, state: "stopped", items: b.items.filter((i) => i.status !== "queued") } : b)), [setBatch]);
  const discard = useCallback(() => setBatch(null), [setBatch]);
  const retry = useCallback((key: string) => {
    setBatch((b) => (b ? { ...b, state: b.state === "done" || b.state === "stopped" ? "running" : b.state, items: b.items.map((i) => (i.key === key ? { ...i, status: "queued", error: undefined } : i)) } : b));
  }, [setBatch]);
  const removeItem = useCallback((key: string) => {
    setBatch((b) => (b ? { ...b, items: b.items.filter((i) => i.key !== key) } : b));
  }, [setBatch]);

  // "Editar" um criativo pronto: gera uma nova versão a partir dele
  const edit = useCallback(async (key: string, instructions: string) => {
    const b = batchRef.current;
    const original = b?.items.find((i) => i.key === key);
    if (!b || !original?.generation?.file_url) return;
    const item: BatchItem = { key: crypto.randomUUID(), copyIndex: original.copyIndex, variation: original.variation, status: "running", editOf: key };
    setBatch((cur) => (cur ? { ...cur, items: [...cur.items, item] } : cur));
    try {
      const generation = await backend.generateCreative({
        ...request(b, original),
        mode: "edit",
        reference: null,
        template_id: null,
        reference_url: original.generation.file_url,
        instructions,
      });
      updateItem(item.key, { status: "done", generation });
      onGenerated();
    } catch (e) {
      updateItem(item.key, { status: "error", error: e instanceof Error ? e.message : "Falha ao editar" });
    }
  }, [setBatch, updateItem, onGenerated]);

  return { batch, loaded, start, pause, resume, stop, discard, retry, removeItem, edit, updateItem };
}
