import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Lock } from "lucide-react";
import { useApp } from "../state/appContext";
import { cheapestPlanWith, creditsLabel, toolCreditsLine } from "../lib/offers";
import type { ToolId } from "../lib/types";
import { checkoutLink, formatMoney } from "../lib/utils";
import { Button, Card } from "./ui";
import { TOOL_META } from "../lib/catalog";

// Cadeado da ferramenta: a compra avulsa (com os créditos inclusos) e o plano que libera tudo, lado a lado
export function LockCard({ id }: { id: ToolId }) {
  const { toolById, plans, plan: current, profile, tools } = useApp();
  const tool = toolById(id);
  const plan = cheapestPlanWith(plans, id, current);
  const activeTools = tools.filter((t) => t.enabled && !t.coming_soon).length;
  const credits = tool && toolCreditsLine(tool);
  const Icon = TOOL_META[id].icon;

  return (
    <Card className="mx-auto max-w-3xl overflow-hidden">
      <div className="flex items-start gap-4 border-b border-line p-6">
        <div className="relative">
          <Icon className="size-8" />
          <Lock className="absolute -right-2 -bottom-1 size-4 rounded-[2px] bg-surface p-0.5 text-muted" />
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold">{tool?.name} está bloqueada</h2>
          <p className="mt-1 text-sm text-muted">
            {tool?.free_trials ? "As gerações grátis desta ferramenta acabaram. " : ""}
            {tool?.pitch || `${tool?.description}.`}
          </p>
        </div>
      </div>

      <div className="grid gap-px bg-line md:grid-cols-2">
        {tool?.checkout_url && (
          <div className="flex flex-col bg-surface p-6">
            <p className="text-sm text-muted">Só esta ferramenta</p>
            <p className="mt-1 font-mono text-3xl tabular">
              {formatMoney(tool.price_cents)}<span className="text-base text-muted">{tool.recurring ? "/mês" : " uma vez"}</span>
            </p>
            <ul className="mt-4 flex-1 space-y-1.5 text-sm">
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Acesso completo a {tool.name}</li>
              {credits && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> {credits}</li>}
              <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Sem precisar de chave de API</li>
            </ul>
            <a href={checkoutLink(tool.checkout_url, profile, "cadeado")} target="_blank" rel="noreferrer" className="mt-5">
              <Button className="w-full">Liberar {tool.name} <ArrowUpRight className="size-4" /></Button>
            </a>
          </div>
        )}

        {plan && (
          <div className="flex flex-col bg-surface p-6">
            <p className="text-sm text-muted">{plan.tools.filter((t) => TOOL_META[t as ToolId]).length >= activeTools ? `As ${activeTools} ferramentas` : `${plan.tools.length} ferramentas`} no {plan.name}</p>
            <p className="mt-1 font-mono text-3xl tabular">{formatMoney(plan.price_cents)}<span className="text-base text-muted">/mês</span></p>
            <p className="mt-4 flex-1 text-sm text-muted">
              {!plan.byok && plan.monthly_credits ? `${creditsLabel(plan.monthly_credits)} por mês. ` : ""}
              {tool?.checkout_url && tool.price_cents && plan.price_cents > tool.price_cents ? `${formatMoney(plan.price_cents - tool.price_cents)} a mais que a ferramenta sozinha.` : ""}
            </p>
            {plan.checkout_url ? (
              <a href={checkoutLink(plan.checkout_url, profile, "cadeado-plano")} target="_blank" rel="noreferrer" className="mt-5">
                <Button variant="outline" className="w-full">Assinar o {plan.name} <ArrowUpRight className="size-4" /></Button>
              </a>
            ) : (
              <Link to="/configuracoes?aba=plano" className="mt-5"><Button variant="outline" className="w-full">Ver planos</Button></Link>
            )}
          </div>
        )}
      </div>

      {!tool?.checkout_url && !plan && (
        <p className="p-6 text-sm text-muted">Fale com o suporte para liberar esta ferramenta.</p>
      )}
    </Card>
  );
}
