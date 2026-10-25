import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Crown, Image as ImageIcon, LayoutGrid, List, Lock, Play, Sparkles, TrendingUp } from "lucide-react";
import { useApp } from "../state/app";
import { backend } from "../lib/backend";
import { DASHBOARD_ORDER, TOOL_META } from "../lib/catalog";
import type { Generation } from "../lib/types";
import { nextPlan } from "../lib/offers";
import { checkoutLink, cn, formatMoney } from "../lib/utils";
import { Badge, Card } from "../components/ui";
import { GenerationCard } from "../components/GenerationCard";
import { AssistantChat } from "../components/AssistantChat";

function Stat({ icon, value, label, sub, color }: { icon: React.ReactNode; value: string; label: string; sub: string; color: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl p-2">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: color }}>{icon}</div>
      <div className="min-w-0">
        <p className="font-display text-xl font-bold">{value}</p>
        <p className="text-xs leading-tight text-muted">{label}</p>
        <p className="mt-0.5 text-[11px] leading-tight text-muted/70">{sub}</p>
      </div>
    </div>
  );
}

function ProgressRing({ value }: { value: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 80 80" className="size-20 -rotate-90">
      <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" className="stroke-surface-2" />
      <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" strokeLinecap="round" stroke="var(--primary)" strokeDasharray={c} strokeDashoffset={c - (c * value) / 100} />
    </svg>
  );
}

export default function Dashboard() {
  const { profile, plan, plans, branding, access, tools, toolById } = useApp();
  const navigate = useNavigate();
  const [gens, setGens] = useState<Generation[]>([]);
  const [view, setView] = useState<"grid" | "list">("grid");

  useEffect(() => {
    backend.listMyGenerations().then(setGens).catch(() => setGens([]));
  }, []);

  const stats = useMemo(() => {
    const monthAgo = Date.now() - 30 * 86400000;
    const recent = gens.filter((g) => new Date(g.created_at).getTime() > monthAgo);
    const toolsUsed = new Set(recent.map((g) => g.tool_id)).size;
    return {
      creatives: gens.filter((g) => g.kind === "image").length,
      videos: gens.filter((g) => g.kind === "video").length,
      recent: recent.length,
      // Produtividade: quantas ferramentas diferentes foram usadas nos últimos 30 dias
      productivity: Math.round((toolsUsed / DASHBOARD_ORDER.length) * 100),
    };
  }, [gens]);

  const firstName = (profile?.full_name || profile?.email || "").split(" ")[0];
  // Próximo degrau da escada (Free/ferramenta avulsa → Básico → Premium)
  const upgradePlan = profile?.role === "admin" ? undefined : nextPlan(plans, plan);
  const live = tools.filter((t) => t.enabled && !t.coming_soon);
  const owned = live.filter((t) => access[t.id]?.status === "full").length;
  // Quanto o cliente já paga em ferramentas avulsas (para mostrar a diferença até o plano)
  const avulsas = live.filter((t) => access[t.id]?.status === "full" && !plan?.tools.includes(t.id) && t.price_cents && t.recurring)
    .reduce((sum, t) => sum + (t.price_cents ?? 0), 0);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="min-w-0 space-y-6">
        <Card className="p-6">
          <h1 className="font-display text-2xl font-bold tracking-tight">Bem-vindo de volta, {firstName}! 👋</h1>
          <p className="mt-1 text-sm text-muted">Seu ecossistema de criação com IA está pronto para transformar ideias em resultados.</p>
          <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Stat icon={<Sparkles className="size-4" />} value={String(stats.creatives)} label="Criativos gerados" sub={stats.creatives ? "Total" : "Sem dados ainda"} color="#6d5efc" />
            <Stat icon={<Play className="size-4" />} value={String(stats.videos)} label="Vídeos renderizados" sub={stats.videos ? "Total" : "Sem dados ainda"} color="#3b82f6" />
            <Stat icon={<TrendingUp className="size-4" />} value={`${stats.productivity}%`} label="Produtividade" sub="Ferramentas usadas (30 dias)" color="#10b981" />
            <Stat icon={<Crown className="size-4" />} value={plan?.name ?? "Teste"} label={plan?.byok ? "Plano com sua API" : "Plano atual"} sub={plan?.byok ? "Uso ilimitado" : `${profile?.credits ?? 0} créditos`} color="#f59e0b" />
          </div>
        </Card>

        <section>
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="font-display text-lg font-bold">O que você quer criar hoje?</h2>
              <p className="text-sm text-muted">Escolha uma ferramenta e comece a criar conteúdos incríveis em segundos.</p>
            </div>
            <div className="flex gap-1 rounded-lg bg-surface p-1">
              <button onClick={() => setView("grid")} className={cn("rounded-md p-1.5", view === "grid" ? "bg-surface-2 text-fg" : "text-muted")} aria-label="Grade"><LayoutGrid className="size-4" /></button>
              <button onClick={() => setView("list")} className={cn("rounded-md p-1.5", view === "list" ? "bg-surface-2 text-fg" : "text-muted")} aria-label="Lista"><List className="size-4" /></button>
            </div>
          </div>
          <div className={cn("grid gap-3", view === "grid" ? "grid-cols-2 md:grid-cols-4" : "grid-cols-1")}>
            {DASHBOARD_ORDER.map((id) => {
              const meta = TOOL_META[id];
              const tool = toolById(id);
              const Icon = meta.icon;
              const a = access[id];
              const soon = !tool?.enabled || tool?.coming_soon;
              return (
                <Link
                  key={id}
                  to={meta.path}
                  className={cn(
                    "group flex rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5",
                    view === "grid" ? "flex-col" : "items-center gap-4",
                  )}
                >
                  <div className={cn("flex items-start justify-between gap-2", view === "list" && "contents")}>
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: meta.color }}>
                      <Icon className="size-5" />
                    </div>
                    <div className={cn("flex flex-wrap items-center justify-end gap-1", view === "list" && "order-last")}>
                      {meta.badge && <Badge tone="brand">{meta.badge}</Badge>}
                      {soon && <Badge>Em breve</Badge>}
                      {!soon && a?.status === "locked" && <Lock className="size-3.5 text-muted" />}
                      {!soon && a?.status === "trial" && <Badge tone="success">{a.trials_left} grátis</Badge>}
                    </div>
                  </div>
                  <div className={cn("min-w-0 flex-1", view === "grid" && "mt-3")}>
                    <p className="font-display font-semibold">{tool?.name ?? meta.menuLabel}</p>
                    <p className="mt-0.5 text-xs text-muted">{tool?.description}</p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Projetos recentes</h2>
            <Link to="/biblioteca" className="text-sm text-primary hover:underline">Ver todos →</Link>
          </div>
          {gens.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
              <ImageIcon className="size-5 shrink-0" />
              Ainda não há projetos. O que você criar nas ferramentas aparece aqui.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {gens.slice(0, 5).map((g) => <GenerationCard key={g.id} g={g} compact />)}
            </div>
          )}
        </section>
      </div>

      <aside className="space-y-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <p className="font-display text-sm font-semibold">Seu desempenho</p>
            <span className="text-xs text-muted">30 dias</span>
          </div>
          <div className="mt-3 flex items-center gap-4">
            <div className="relative">
              <ProgressRing value={stats.productivity} />
              <span className="absolute inset-0 flex items-center justify-center font-display text-sm font-bold">{stats.productivity}%</span>
            </div>
            <p className="text-xs text-muted">
              {stats.recent ? `${stats.recent} ${stats.recent === 1 ? "geração" : "gerações"} nos últimos 30 dias.` : "Nenhuma geração nos últimos 30 dias."}
            </p>
          </div>
        </Card>

        {upgradePlan && (
          <div className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 to-accent/10 p-5">
            <p className="flex items-center gap-2 font-display text-sm font-semibold">
              <span className="bg-brand flex size-7 items-center justify-center rounded-lg text-white"><Crown className="size-3.5" /></span>
              {branding.app_name} {upgradePlan.name}
            </p>
            <p className="mt-2 text-xs text-muted">
              {owned < live.length && upgradePlan.tools.length >= live.length
                ? `Você tem ${owned} de ${live.length} ferramentas. Libere todas`
                : "Mais créditos para criar"}
              {upgradePlan.byok ? "" : `, com ${upgradePlan.monthly_credits.toLocaleString("pt-BR")} créditos por mês`}, por {formatMoney(upgradePlan.price_cents)}/mês
              {avulsas > 0 && upgradePlan.price_cents > avulsas ? ` (só ${formatMoney(upgradePlan.price_cents - avulsas)} a mais do que você já paga)` : ""}.
            </p>
            {upgradePlan.checkout_url ? (
              <a href={checkoutLink(upgradePlan.checkout_url, profile, "inicio")} target="_blank" rel="noreferrer" className="bg-brand mt-4 flex h-10 w-full items-center justify-center rounded-xl text-sm font-medium text-white shadow-md shadow-primary/25">
                Assinar o {upgradePlan.name}
              </a>
            ) : (
              <button onClick={() => navigate("/configuracoes?aba=plano")} className="bg-brand mt-4 h-10 w-full rounded-xl text-sm font-medium text-white shadow-md shadow-primary/25">
                Upgrade agora
              </button>
            )}
          </div>
        )}

        <AssistantChat firstName={firstName} />
      </aside>
    </div>
  );
}
