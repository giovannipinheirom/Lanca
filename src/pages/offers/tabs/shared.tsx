import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";
import type { DecisionKind, MethodActionId } from "../../../lib/types";
import { DECISION_LABEL, EVIDENCE_TONE, useAction } from "./method";
import { cn } from "../../../lib/utils";
import { Badge } from "../../../components/ui";

// Peças comuns das abas da oferta (F3 a F6)

export function ActionLocked({ id, what }: { id: MethodActionId; what: string }) {
  const { cheapestPlan } = useAction(id);
  return (
    <Link to="/configuracoes?aba=plano" className="flex items-start gap-3 rounded-[var(--radius-control)] border border-dashed border-line-strong p-4 text-sm text-muted hover:text-fg">
      <Lock className="mt-0.5 size-4 shrink-0" />
      <span>{what} vem {cheapestPlan ? `no plano ${cheapestPlan.name} (e acima)` : "num plano acima do seu"}. Ver planos.</span>
    </Link>
  );
}

export function Evidence({ e }: { e: keyof typeof EVIDENCE_TONE }) {
  return <Badge tone={EVIDENCE_TONE[e] ?? "neutral"}>{e.toLowerCase()}</Badge>;
}

export function DecisionBadge({ d, className }: { d: DecisionKind; className?: string }) {
  const tone = d === "escalar" ? "success" : d === "matar" ? "danger" : d === "continuar" ? "brand" : "neutral";
  return <Badge tone={tone} className={className}>{DECISION_LABEL[d]}</Badge>;
}

/** Régua de confiança 0–100; abaixo de 50 o método manda coletar mais dados. */
export function Confidence({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2" title="Abaixo de 50%, o método pede mais dados antes de decidir">
      <div className="relative h-1.5 w-28 bg-line" role="img" aria-label={`Confiança ${value}%`}>
        <span className={cn("absolute inset-y-0 left-0", value >= 50 ? "bg-fg" : "bg-muted")} style={{ width: `${value}%` }} />
        <span className="absolute inset-y-[-3px] left-1/2 w-px bg-line-strong" />
      </div>
      <span className="font-mono text-xs tabular">{value}%</span>
    </div>
  );
}

export function Section({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="font-display text-lg font-bold">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

