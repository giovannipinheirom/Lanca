import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { MENU_ORDER, TOOL_META } from "../lib/catalog";
import type { Generation } from "../lib/types";
import { nextPlan } from "../lib/offers";
import { checkoutLink, cn, formatMoney } from "../lib/utils";
import { Button, Card, Metric, Odometer, TiltCard } from "../components/ui";
import { GenerationCard } from "../components/GenerationCard";
import { AssistantChat } from "../components/AssistantChat";
import { RadarGlance } from "../components/RadarGlance";
import { OffersGlance } from "../components/offers/OffersGlance";

const DAY = 86400000;

function greeting(d: Date) {
  const h = d.getHours();
  return h < 5 ? "Boa noite" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

// Régua de 9 marcas: quantas ferramentas foram usadas no período (leitura de instrumento, não anel decorativo)
function ToolGauge({ used, total }: { used: number; total: number }) {
  return (
    <div className="mt-2 flex gap-[3px]" role="img" aria-label={`${used} de ${total} ferramentas usadas`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("h-1.5 flex-1", i < used ? "bg-fg" : "bg-line")} />
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { profile, plan, plans, branding, access, tools, toolById } = useApp();
  const navigate = useNavigate();
  const [gens, setGens] = useState<Generation[] | null>(null);
  const now = useMemo(() => new Date(), []);

  useEffect(() => {
    backend.listMyGenerations({ limit: 200 }).then(setGens).catch(() => setGens([]));
  }, []);

  const live = tools.filter((t) => t.enabled && !t.coming_soon);
  const stats = useMemo(() => {
    const list = gens ?? [];
    const recent = list.filter((g) => new Date(g.created_at).getTime() > now.getTime() - 30 * DAY);
    const week = list.filter((g) => new Date(g.created_at).getTime() > now.getTime() - 7 * DAY).length;
    return { recent: recent.length, week, toolsUsed: new Set(recent.map((g) => g.tool_id)).size };
  }, [gens, now]);

  const firstName = (profile?.full_name || profile?.email || "").split(/[\s@]/)[0];
  const upgradePlan = profile?.role === "admin" ? undefined : nextPlan(plans, plan);
  const owned = live.filter((t) => access[t.id]?.status === "full").length;
  // Quanto o cliente já paga em ferramentas avulsas (para mostrar a diferença até o plano)
  const avulsas = live.filter((t) => access[t.id]?.status === "full" && !plan?.tools.includes(t.id) && t.price_cents && t.recurring)
    .reduce((sum, t) => sum + (t.price_cents ?? 0), 0);
  const dateLabel = now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  const summary = gens === null
    ? " "
    : stats.recent === 0
      ? "Nenhuma geração nos últimos 30 dias. Escolha uma ferramenta abaixo para começar."
      : `${stats.recent} ${stats.recent === 1 ? "geração" : "gerações"} nos últimos 30 dias, ${stats.week} nesta semana, em ${stats.toolsUsed} de ${live.length || 9} ferramentas.`;

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-10">
        <header>
          <p className="font-mono text-xs text-muted first-letter:uppercase">{dateLabel}</p>
          <h1 className="reveal-mask mt-2 font-display text-4xl font-bold md:text-5xl">
            {greeting(now)}, {firstName}.
          </h1>
          <p className="reveal-mask-2 mt-3 max-w-2xl text-base text-muted">{summary}</p>
        </header>

        {/* Painel de leituras: uma faixa só, dividida por fios de 1 px */}
        <section aria-label="Resumo da conta">
          <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-4">
            <div className="bg-surface p-4 md:p-5">
              <Metric
                label="Créditos"
                value={plan?.byok || profile?.role === "admin" ? "—" : <Odometer value={profile?.credits ?? 0} />}
                detail={profile?.role === "admin" ? "Administrador não gasta créditos" : plan?.byok ? "Plano com a sua chave de API" : plan ? `${plan.monthly_credits.toLocaleString("pt-BR")} por mês no ${plan.name}` : "Sem plano"}
              />
            </div>
            <div className="bg-surface p-4 md:p-5">
              <Metric label="Gerações · 30 dias" value={gens === null ? "…" : stats.recent.toLocaleString("pt-BR")} detail={gens === null ? " " : `${stats.week} nos últimos 7 dias`} />
            </div>
            <div className="bg-surface p-4 md:p-5">
              <Metric label="Ferramentas em uso" value={<>{stats.toolsUsed}<span className="text-muted">/{live.length || 9}</span></>} />
              <ToolGauge used={stats.toolsUsed} total={live.length || 9} />
            </div>
            <div className="bg-surface p-4 md:p-5">
              <Metric
                label="Plano"
                value={<span className="font-display text-2xl font-bold">{plan?.name ?? "Teste"}</span>}
                detail={plan?.price_cents ? `${formatMoney(plan.price_cents)}/mês` : `${owned} de ${live.length} ferramentas liberadas`}
              />
            </div>
          </Card>
        </section>

        <OffersGlance />

        <section aria-labelledby="ferramentas">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="ferramentas" className="font-display text-2xl font-bold">Ferramentas</h2>
            <p className="hidden font-mono text-xs text-muted sm:block">{owned} liberadas · {live.length - owned} com teste ou bloqueadas</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MENU_ORDER.map((id) => {
              const meta = TOOL_META[id];
              const tool = toolById(id);
              const Icon = meta.icon;
              const a = access[id];
              const soon = !tool?.enabled || tool?.coming_soon;
              const status = soon ? "em breve"
                : a?.status === "locked" ? "bloqueada"
                  : a?.status === "trial" ? `${a.trials_left} ${a.trials_left === 1 ? "geração grátis" : "gerações grátis"}`
                    : plan?.byok ? "sua chave de API"
                      : `${tool?.credit_cost ?? 1} ${(tool?.credit_cost ?? 1) === 1 ? "crédito" : "créditos"} por uso`;
              return (
                <TiltCard key={id} className={cn("rounded-[var(--radius-panel)] border border-line bg-surface hover:border-line-strong", soon && "opacity-60")}>
                  <Link to={meta.path} className="flex h-full flex-col p-5" aria-disabled={soon || undefined}>
                    <div className="flex items-start justify-between">
                      <Icon className="size-7 text-fg" />
                      <ArrowUpRight className="size-4 text-muted" />
                    </div>
                    <p className="mt-6 font-display text-lg font-bold">{tool?.name ?? meta.menuLabel}</p>
                    <p className="mt-1 text-sm text-muted">{tool?.description}</p>
                    <p className={cn("mt-4 border-t border-line pt-3 font-mono text-xs", a?.status === "locked" ? "text-muted" : a?.status === "trial" ? "text-primary-ink" : "text-muted")}>
                      {status}
                    </p>
                  </Link>
                </TiltCard>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="recentes">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 id="recentes" className="font-display text-2xl font-bold">Recentes</h2>
            <Link to="/biblioteca" className="text-sm text-primary-ink underline-offset-4 hover:underline">Abrir a biblioteca</Link>
          </div>
          {gens === null ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => <div key={i} className="aspect-square animate-pulse rounded-[var(--radius-panel)] bg-surface-2" />)}
            </div>
          ) : gens.length === 0 ? (
            <p className="rounded-[var(--radius-panel)] border border-dashed border-line-strong p-6 text-sm text-muted">
              O que você gerar nas ferramentas aparece aqui, com o mais novo primeiro.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {gens.slice(0, 5).map((g) => <GenerationCard key={g.id} g={g} compact />)}
            </div>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        <RadarGlance />
        {upgradePlan && (
          <Card className="relative overflow-hidden p-5">
            <span className="absolute inset-x-0 top-0 h-[2px] bg-primary" />
            <p className="font-mono text-xs text-muted">Próximo degrau</p>
            <p className="mt-1 font-display text-2xl font-bold">{branding.app_name} {upgradePlan.name}</p>
            <p className="mt-1 font-mono text-base tabular">{formatMoney(upgradePlan.price_cents)}<span className="text-muted">/mês</span></p>
            <ul className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
              {owned < live.length && upgradePlan.tools.length >= live.length && (
                <li>Libera as {live.length} ferramentas (hoje você tem {owned})</li>
              )}
              {!upgradePlan.byok && <li>{upgradePlan.monthly_credits.toLocaleString("pt-BR")} créditos por mês</li>}
              {avulsas > 0 && upgradePlan.price_cents > avulsas && (
                <li className="text-muted">{formatMoney(upgradePlan.price_cents - avulsas)} a mais do que você já paga em ferramentas avulsas</li>
              )}
            </ul>
            {upgradePlan.checkout_url ? (
              <a
                href={checkoutLink(upgradePlan.checkout_url, profile, "inicio")}
                target="_blank"
                rel="noreferrer"
                className="press mt-5 flex h-9 w-full items-center justify-center rounded-[var(--radius-control)] bg-primary text-sm font-medium text-on-primary hover:brightness-[1.06]"
              >
                Assinar o {upgradePlan.name}
              </a>
            ) : (
              <Button className="mt-5 w-full" onClick={() => navigate("/configuracoes?aba=plano")}>Ver planos</Button>
            )}
          </Card>
        )}

        <AssistantChat firstName={firstName} />
      </aside>
    </div>
  );
}
