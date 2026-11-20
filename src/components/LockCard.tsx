import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, Lock } from "lucide-react";
import { backend } from "../lib/backend";
import { trackEvent } from "../lib/track";
import { downsellPack, proPlan, upgradeLabel } from "../lib/upgrade";
import type { Generation } from "../lib/types";
import { GenerationCard } from "./GenerationCard";
import { useApp } from "../state/appContext";
import { cheapestPlanWith, creditsLabel, toolCreditsLine } from "../lib/offers";
import type { ToolId } from "../lib/types";
import { PLAN_COPY, PRICING } from "../lib/pricing";
import { toast } from "sonner";
import { errorMessage } from "../lib/utils";
import { checkoutLink, formatMoney } from "../lib/utils";
import { Button, Card } from "./ui";
import { TOOL_META } from "../lib/catalog";

// "Seu criativo está na Biblioteca": o nome de uma peça de cada ferramenta
const PIECE: Partial<Record<ToolId, string>> = {
  criativos: "Seu criativo está", carrosseis: "Seu carrossel está", videos: "Seu vídeo está", thumbnails: "Sua thumbnail está",
  paginas: "Sua página está", copies: "Sua copy está", influencer: "Seu influencer está", fotos: "Suas fotos estão", slides: "Sua apresentação está",
};

// Cadeado do Lança Radar (briefing de 12/11/2026, §2): primeiro o resultado do uso grátis, depois o Pro e,
// como alternativa, 20 créditos avulsos. A ferramenta nunca some: o cadeado é o que vende o upgrade.
function RadarLock({ id }: { id: ToolId }) {
  const { toolById, plans, creditPacks, profile, radarPreview } = useApp();
  const tool = toolById(id);
  const [last, setLast] = useState<Generation | null | undefined>(undefined);
  const pro = proPlan(plans);
  const pack = downsellPack(creditPacks);
  const Icon = TOOL_META[id].icon;

  useEffect(() => {
    if (!radarPreview) trackEvent("lock_screen_viewed", { tool: id });
    backend.listMyGenerations({ tool: id, limit: 1 }).then((g) => setLast(g[0] ?? null)).catch(() => setLast(null));
  }, [id, radarPreview]);

  const click = (target: string) => { if (!radarPreview) trackEvent("upgrade_clicked", { tool: id, target }); };
  const proHref = pro?.checkout_url ? checkoutLink(pro.checkout_url, profile, "cadeado-pro") : null;
  const { refresh } = useApp();
  const [busy, setBusy] = useState<"pro" | "creditos" | null>(null);
  // Assinante no cartão (Stripe): upgrade e créditos com 1 clique, sem digitar o cartão de novo
  // Na prévia do admin os botões não cobram nem abrem checkout: só dizem o que o cliente veria
  const oneClick = radarPreview || !!profile?.stripe_customer_id;
  async function run(kind: "pro" | "creditos") {
    if (radarPreview) {
      toast(kind === "pro" ? "Prévia: aqui o cliente passa para o Pro com 1 clique." : "Prévia: aqui o cliente compra os créditos com 1 clique.");
      return;
    }
    click(kind);
    setBusy(kind);
    try {
      if (kind === "pro") await backend.upgradeToPro();
      else await backend.buyDownsellCredits();
      await refresh();
      toast.success(kind === "pro" ? "Pronto: você está no Pro." : "Créditos adicionados.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="mx-auto max-w-3xl overflow-hidden">
      {last && (
        <div className="flex items-center gap-4 border-b border-line bg-fill/40 p-5">
          <div className="w-28 shrink-0"><GenerationCard g={last} compact /></div>
          <div className="min-w-0">
            <p className="font-medium">{PIECE[id] ?? "O resultado está"} na Biblioteca</p>
            <p className="mt-0.5 text-sm text-muted">{last.title}</p>
            <Link to="/biblioteca" className="mt-2 inline-block text-sm text-primary-ink hover:underline">Abrir a Biblioteca</Link>
          </div>
        </div>
      )}
      <div className="p-6 md:p-8">
        <div className="flex items-center gap-2 text-sm text-muted">
          <span className="relative"><Icon className="size-5" /><Lock className="absolute -right-1.5 -bottom-1 size-3.5 rounded-full bg-surface p-0.5" /></span>
          {tool?.name} · {PLAN_COPY.badge_locked}
        </div>
        <h2 className="mt-3 font-display text-3xl font-bold">Gostou? Libere ilimitado no Pro.</h2>
        <p className="mt-2 text-base text-muted">Pro: todas as ferramentas sem cadeado e 300 créditos por mês.</p>
        <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-6">
          {oneClick ? (
            <Button size="lg" loading={busy === "pro"} onClick={() => run("pro")}>{upgradeLabel(true)}</Button>
          ) : proHref ? (
            <a href={proHref} target="_blank" rel="noreferrer" onClick={() => click("pro")}>
              <Button size="lg">{upgradeLabel(true)} <ArrowUpRight className="size-4" /></Button>
            </a>
          ) : (
            <Link to="/configuracoes?aba=plano" onClick={() => click("pro")}><Button size="lg">{upgradeLabel(true)}</Button></Link>
          )}
          {oneClick ? (
            <button onClick={() => run("creditos")} disabled={!!busy} className="text-sm text-primary-ink hover:underline disabled:opacity-50">
              Comprar {PRICING.credits_20.credits} créditos por R$ {PRICING.credits_20.price_cents / 100}
            </button>
          ) : pack && (
            <a href={checkoutLink(pack.checkout_url!, profile, "cadeado-creditos")} target="_blank" rel="noreferrer" onClick={() => click("creditos")} className="text-sm text-primary-ink hover:underline">
              Comprar {pack.credits} créditos por {formatMoney(pack.price_cents)}
            </a>
          )}
        </div>
      </div>
    </Card>
  );
}

// Cadeado da ferramenta: a compra avulsa (com os créditos inclusos) e o plano que libera tudo, lado a lado
export function LockCard({ id }: { id: ToolId }) {
  const { plan: current, radarPreview } = useApp();
  if (radarPreview || current?.credits_unlock) return <RadarLock id={id} />;
  return <ClassicLock id={id} />;
}

function ClassicLock({ id }: { id: ToolId }) {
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
          <Lock className="absolute -right-2 -bottom-1 size-4 rounded-full bg-surface p-0.5 text-muted" />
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
