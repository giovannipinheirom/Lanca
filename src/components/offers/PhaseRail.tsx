import { Fragment } from "react";
import { GATE_G5, GATE_ON_EXIT, PHASES, phaseIndex, type OfferPhase } from "../../lib/offerMethod";
import { cn } from "../../lib/utils";

// Trilho das fases (seção 12.3: "mini trilho com a fase atual iluminada"). Entre as fases ficam os portões.
// Quando a fase muda, o nó novo acende uma vez (cerimônia do portão, seção 13.2-3); com "menos movimento", só aparece.
export function PhaseRail({ fase, compact, className }: { fase: OfferPhase; compact?: boolean; className?: string }) {
  const cur = phaseIndex(fase);
  return (
    <ol className={cn("flex items-center", className)} aria-label={`Fase atual: ${PHASES[cur]?.label}`}>
      {PHASES.map((p, i) => {
        const gate = GATE_ON_EXIT[PHASES[i - 1]?.id as OfferPhase];
        const done = i < cur;
        const on = i === cur;
        return (
          <Fragment key={p.id}>
            {i > 0 && (
              <li aria-hidden="true" className="relative flex flex-1 items-center">
                <span className={cn("h-0.5 w-full rounded-full", i <= cur ? "bg-primary" : "bg-line-strong")} />
                {gate && !compact && (
                  <span className={cn("absolute left-1/2 -translate-x-1/2 -translate-y-[calc(50%+10px)] text-xs", i <= cur ? "font-medium text-primary-ink" : "text-muted")}>
                    {gate.id}
                  </span>
                )}
              </li>
            )}
            <li className="flex flex-col items-center" aria-current={on ? "step" : undefined}>
              <span
                key={on ? `on-${fase}` : p.id}
                title={p.label}
                className={cn(
                  "block shrink-0 rounded-full border-2",
                  compact ? "size-2.5" : "size-3.5",
                  on && "gate-lit border-primary bg-primary ring-4 ring-primary/20",
                  done && "border-primary bg-primary",
                  !on && !done && "border-line-strong bg-surface",
                )}
              />
              {!compact && (
                <span className={cn("mt-2 hidden text-xs whitespace-nowrap md:block", on ? "font-medium text-fg" : "text-muted")}>{p.label}</span>
              )}
            </li>
            {/* Depois de encerrada, o pós-mortem (G5) vira padrão aprendido */}
            {!compact && i === PHASES.length - 1 && (
              <li aria-hidden="true" className="ml-2 -translate-y-[9px] self-start font-mono text-xs text-muted" title={GATE_G5.name}>{GATE_G5.id}</li>
            )}
          </Fragment>
        );
      })}
    </ol>
  );
}
