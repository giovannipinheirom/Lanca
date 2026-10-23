import { Link } from "react-router-dom";
import { ExternalLink, Lock } from "lucide-react";
import { useApp } from "../state/app";
import type { ToolId } from "../lib/types";
import { formatMoney } from "../lib/utils";
import { Button, Card } from "./ui";

// Cadeado da ferramenta: link de compra avulsa e planos que a incluem
export function LockCard({ id }: { id: ToolId }) {
  const { toolById, plans } = useApp();
  const tool = toolById(id);
  const plansWithTool = plans.filter((p) => p.active && p.tools.includes(id) && p.price_cents > 0);
  return (
    <Card className="mx-auto max-w-xl p-8 text-center">
      <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Lock className="size-6" />
      </div>
      <h2 className="mt-4 font-display text-xl font-bold">Desbloqueie {tool?.name}</h2>
      <p className="mt-2 text-sm text-muted">
        {tool?.free_trials ? "Você já usou suas gerações grátis desta ferramenta. " : ""}
        {tool?.description}. Libere o acesso para continuar criando.
      </p>
      <div className="mt-6 flex flex-col items-center gap-2">
        {tool?.checkout_url && (
          <a href={tool.checkout_url} target="_blank" rel="noreferrer" className="w-full max-w-xs">
            <Button variant="brand" size="lg" className="w-full">
              Liberar por {formatMoney(tool.price_cents)} <ExternalLink className="size-4" />
            </Button>
          </a>
        )}
        {plansWithTool.length > 0 && (
          <Link to="/configuracoes?aba=plano" className="w-full max-w-xs">
            <Button variant="outline" size="lg" className="w-full">Ver planos com tudo liberado</Button>
          </Link>
        )}
        {!tool?.checkout_url && plansWithTool.length === 0 && (
          <p className="text-xs text-muted">Fale com o suporte para liberar esta ferramenta.</p>
        )}
      </div>
    </Card>
  );
}
