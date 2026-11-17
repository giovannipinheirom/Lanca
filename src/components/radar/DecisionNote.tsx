import type { DecisionRead } from "../../lib/radarInsights";
import { cn } from "../../lib/utils";

// Leitura de decisão (17/11/2026): o que o sinal sugere fazer, sempre marcado como hipótese
const TONE: Record<DecisionRead["tone"], string> = { go: "bg-primary/8 text-fg", wait: "bg-fill/70 text-fg", stop: "bg-danger/8 text-fg" };
const DOT: Record<DecisionRead["tone"], string> = { go: "bg-primary", wait: "bg-muted", stop: "bg-danger" };

export function DecisionNote({ read, className, compact }: { read: DecisionRead; className?: string; compact?: boolean }) {
  return (
    <div className={cn("rounded-[12px] px-3.5 py-3", TONE[read.tone], className)}>
      <p className="flex items-center gap-2 text-sm font-medium">
        <span className={cn("size-2 shrink-0 rounded-full", DOT[read.tone])} aria-hidden="true" />
        {read.title}
        <span className="rounded-full bg-warning/14 px-2 py-px text-xs font-normal text-warning">hipótese</span>
      </p>
      {!compact && <p className="mt-1 text-sm text-muted">{read.text}</p>}
    </div>
  );
}
