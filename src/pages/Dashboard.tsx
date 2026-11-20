import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { MENU_ORDER, TOOL_META } from "../lib/catalog";
import type { Generation } from "../lib/types";
import { nextPlan } from "../lib/offers";
import { checkoutLink, cn, formatMoney } from "../lib/utils";
import { Button, Card, TiltCard } from "../components/ui";
import { GenerationCard } from "../components/GenerationCard";
import { AssistantChat } from "../components/AssistantChat";
import { RadarGlance } from "../components/RadarGlance";
import { RadarMiningPanel } from "../components/RadarMiningPanel";
import { OffersGlance } from "../components/offers/OffersGlance";
import { FirstWeek } from "../components/FirstWeek";
import { WeekHome } from "../components/radar/WeekHome";
import { useRadarAccess } from "../state/useRadarAccess";

// Quem tem o radar abre o Início na mineração da semana (20/11/2026); os outros continuam no Início de antes
export default function Dashboard() {
  const radar = useRadarAccess();
  return radar ? <RadarHome /> : <ClassicHome />;
}

function useRecent() {
  const [gens, setGens] = useState<Generation[] | null>(null);
  useEffect(() => {
    backend.listMyGenerations({ limit: 200 }).then(setGens).catch(() => setGens([]));
  }, []);
  return gens;
}

function RadarHome() {
  const { profile, access, toolById } = useApp();
  const gens = useRecent();
  const firstName = (profile?.full_name || profile?.email || "").split(/[\s@]/)[0];
  return (
    <div className="space-y-12">
      <WeekHome next={<FirstWeek />} />

      {/* O gráfico da mineração: a mesma leitura, leitura a leitura */}
      <RadarMiningPanel />

      {/* Ferramentas compactas: levar a oferta escolhida para o anúncio */}
      <section aria-labelledby="criar-ia">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 id="criar-ia" className="font-display text-2xl font-semibold">Levar para o anúncio</h2>
          <p className="hidden text-sm text-muted sm:block">Com o DNA da oferta que você começou</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {MENU_ORDER.map((id) => {
            const meta = TOOL_META[id];
            const tool = toolById(id);
            if (!tool?.enabled || tool.coming_soon) return null;
            const Icon = meta.icon;
            const a = access[id];
            return (
              <Link key={id} to={meta.path} className="press flex items-center gap-3 rounded-[14px] bg-surface p-3 shadow-[var(--shadow-hairline)] hover:bg-surface-2">
                <Icon className="size-5 shrink-0 text-primary-ink" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{tool.name}</span>
                  <span className={cn("block text-xs", a?.status === "trial" ? "text-primary-ink" : "text-muted")}>
                    {a?.status === "locked" ? "bloqueada" : a?.status === "trial" ? `${a.trials_left} grátis` : "liberada"}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-6">
        <OffersGlance />
        <AssistantChat firstName={firstName} />
      </div>

      {!!gens?.length && (
        <section aria-labelledby="recentes">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 id="recentes" className="font-display text-2xl font-semibold">Recentes</h2>
            <Link to="/biblioteca" className="text-sm text-primary-ink underline-offset-4 hover:underline">Abrir a biblioteca</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            {gens.slice(0, 5).map((g) => <GenerationCard key={g.id} g={g} compact />)}
          </div>
        </section>
      )}
    </div>
  );
}

function ClassicHome() {
  const { profile, plan, plans, branding, access, tools, toolById } = useApp();
  const navigate = useNavigate();
  const gens = useRecent();

  const live = tools.filter((t) => t.enabled && !t.coming_soon);
  const firstName = (profile?.full_name || profile?.email || "").split(/[\s@]/)[0];
  const upgradePlan = profile?.role === "admin" ? undefined : nextPlan(plans, plan);
  const owned = live.filter((t) => access[t.id]?.status === "full").length;
  // Quanto o cliente já paga em ferramentas avulsas (para mostrar a diferença até o plano)
  const avulsas = live.filter((t) => access[t.id]?.status === "full" && !plan?.tools.includes(t.id) && t.price_cents && t.recurring)
    .reduce((sum, t) => sum + (t.price_cents ?? 0), 0);

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-10">
        {/* Primeira semana guiada: some quando o caminho termina ou quando a pessoa esconde */}
        <FirstWeek />

        {/* O Início abre no gráfico da mineração: o dado que move a decisão, não saudação nem contadores */}
        <RadarMiningPanel />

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
            <p className="rounded-[var(--radius-panel)] bg-fill/50 p-6 text-sm text-muted">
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
