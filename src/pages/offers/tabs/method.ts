import { useEffect, useState } from "react";
import { useApp } from "../../../state/appContext";
import { backend } from "../../../lib/backend";
import type { DecisionKind, MethodAction, MethodActionId } from "../../../lib/types";

// Utilitários das abas da oferta (F3 a F6). Os componentes visuais ficam em shared.tsx.

let actionsCache: Promise<MethodAction[]> | null = null;
const loadActions = () => (actionsCache ??= backend.listMethodActions().catch(() => []));

/** Acesso e custo de uma ação de IA do método. Fora do plano, a tela mostra o convite em vez do botão. */
export function useAction(id: MethodActionId) {
  const { access, plan, plans } = useApp();
  const [action, setAction] = useState<MethodAction | null>(null);
  useEffect(() => { loadActions().then((a) => setAction(a.find((x) => x.id === id) ?? null)); }, [id]);
  const allowed = (access[id]?.status ?? "locked") === "full";
  const cheapestPlan = plans.filter((p) => p.active && (p.tools as string[]).includes(id)).sort((a, b) => a.price_cents - b.price_cents)[0];
  const n = action?.credit_cost ?? 1;
  const cost = plan?.byok ? "sua chave de API" : `${n} ${n === 1 ? "crédito" : "créditos"}`;
  return { allowed, cost, action, cheapestPlan };
}

export const EVIDENCE_TONE = { VISTO: "success", INFERIDO: "warning", "FALTA DADO": "danger" } as const;

export const DECISION_LABEL: Record<DecisionKind, string> = {
  continuar: "Continuar", matar: "Matar", escalar: "Escalar", coletar_dados: "Coletar mais dados",
};

export const brl = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
export const pct = (v: number | null | undefined, digits = 2) => (v == null ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: digits })}%`);
export const when = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
