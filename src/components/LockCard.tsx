import { Link } from "react-router-dom";
import { Check, Crown, ExternalLink, Lock } from "lucide-react";
import { useApp } from "../state/appContext";
import { cheapestPlanWith, creditsLabel, toolCreditsLine } from "../lib/offers";
import type { ToolId } from "../lib/types";
import { checkoutLink, formatMoney } from "../lib/utils";
import { Button, Card } from "./ui";

// Cadeado da ferramenta: oferta da compra avulsa (com os créditos inclusos) e o plano que libera tudo
export function LockCard({ id }: { id: ToolId }) {
  const { toolById, plans, plan: current, profile, tools } = useApp();
  const tool = toolById(id);
  const plan = cheapestPlanWith(plans, id, current);
  const activeTools = tools.filter((t) => t.enabled && !t.coming_soon).length;
  const credits = tool && toolCreditsLine(tool);

  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Lock className="size-6" />
      </div>
      <h2 className="mt-4 font-display text-xl font-bold">Desbloqueie {tool?.name}</h2>
      <p className="mt-2 text-sm text-muted">
        {tool?.free_trials ? "Você já usou suas gerações grátis desta ferramenta. " : ""}
        {tool?.pitch || `${tool?.description}.`}
      </p>

      {tool?.checkout_url && (
        <div className="mt-6 rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <p className="font-display text-3xl font-bold">
            {formatMoney(tool.price_cents)}
            <span className="text-sm font-normal text-muted">{tool.recurring ? "/mês" : " pagamento único"}</span>
          </p>
          <ul className="mx-auto mt-3 max-w-xs space-y-1.5 text-left text-sm">
            <li className="flex gap-2"><Check className="size-4 shrink-0 text-success" /> Acesso completo a {tool.name}</li>
            {credits && <li className="flex gap-2"><Check className="size-4 shrink-0 text-success" /> {credits}</li>}
            <li className="flex gap-2"><Check className="size-4 shrink-0 text-success" /> Sem precisar de chave de API</li>
          </ul>
          <a href={checkoutLink(tool.checkout_url, profile, "cadeado")} target="_blank" rel="noreferrer" className="mx-auto mt-4 block max-w-xs">
            <Button variant="brand" size="lg" className="w-full">Liberar agora <ExternalLink className="size-4" /></Button>
          </a>
        </div>
      )}

      {plan && (
        <div className="mt-4 rounded-2xl border border-line p-4 text-sm">
          <p className="flex items-center justify-center gap-1.5 font-medium">
            <Crown className="size-4 text-warning" />
            {tool?.checkout_url ? "Ou leve" : "Leve"} {plan.tools.length >= activeTools ? `todas as ${activeTools} ferramentas` : `${plan.tools.length} ferramentas`} no {plan.name}
          </p>
          <p className="mt-1 text-muted">
            {formatMoney(plan.price_cents)}/mês{!plan.byok && plan.monthly_credits ? ` com ${creditsLabel(plan.monthly_credits)} por mês` : ""}
            {tool?.checkout_url && tool.price_cents && plan.price_cents > tool.price_cents ? `: só ${formatMoney(plan.price_cents - tool.price_cents)} a mais` : ""}
          </p>
          {plan.checkout_url ? (
            <a href={checkoutLink(plan.checkout_url, profile, "cadeado-plano")} target="_blank" rel="noreferrer" className="mx-auto mt-3 block max-w-xs">
              <Button variant="outline" className="w-full">Assinar o {plan.name} <ExternalLink className="size-4" /></Button>
            </a>
          ) : (
            <Link to="/configuracoes?aba=plano" className="mx-auto mt-3 block max-w-xs">
              <Button variant="outline" className="w-full">Ver planos</Button>
            </Link>
          )}
        </div>
      )}

      {!tool?.checkout_url && !plan && (
        <p className="mt-6 text-xs text-muted">Fale com o suporte para liberar esta ferramenta.</p>
      )}
    </Card>
  );
}
