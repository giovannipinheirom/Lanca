import type { ReactNode } from "react";
import { cn } from "../lib/utils";

// Abertura das telas de criação das ferramentas (seção 12.1: nada de herói centralizado com selo em pílula e
// palavra colorida). Alinhada à esquerda, título concreto, uma frase do que acontece e as ações.
export function ToolIntro({ title, text, actions, className }: { title: ReactNode; text: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-6 border-b border-line pb-8", className)}>
      <div className="max-w-2xl">
        <h2 className="reveal-mask font-display text-3xl font-bold md:text-4xl">{title}</h2>
        <p className="reveal-mask-2 mt-3 text-base text-muted">{text}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
