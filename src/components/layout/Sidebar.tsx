import { NavLink, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import {
  Bookmark, BookMarked, ChevronDown, ChevronsLeft, ChevronsRight, Crosshair, GraduationCap, LayoutDashboard, Layers, Library, Lock, LogOut, Radar, Settings, Shield, type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { useApp } from "../../state/appContext";
import { backend } from "../../lib/backend";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import { cn, initials } from "../../lib/utils";
import { uiTransition } from "../../styles/motion";
import { Logo } from "../Logo";
import { useRadarAccess } from "../../state/useRadarAccess";
import { PLAN_COPY } from "../../lib/pricing";
import { Switch } from "../ui";

interface Item {
  to: string;
  label: string;
  icon: LucideIcon | React.ComponentType<{ className?: string }>;
  soon?: boolean;
  locked?: boolean;
  free?: number; // usos grátis restantes (selo "1 grátis")
  hint?: string;
}

// Rota ativa: "/" só no início; as outras também valem para subpáginas. Itens do radar com ?ver= comparam a aba.
function isActive(to: string, path: string, search: string) {
  const [base, query] = to.split("?");
  if (base === "/") return path === "/";
  if (base === "/radar") {
    const ver = new URLSearchParams(search).get("ver");
    const want = query ? new URLSearchParams(query).get("ver") : null;
    if (path !== "/radar") return !want && path.startsWith("/radar/");
    return ver === want || (!want && (ver === null || ver === "comparar"));
  }
  return path === base || path.startsWith(`${base}/`);
}

const TOOLS_KEY = "lanca-menu-ferramentas";

function NavItem({ item, collapsed, active, onNavigate, layoutGroup }: {
  item: Item;
  collapsed: boolean;
  active: boolean;
  onNavigate?: () => void;
  layoutGroup: string;
}) {
  const Icon = item.icon;
  const base = cn("relative flex h-[34px] items-center gap-2.5 rounded-[8px] px-2.5 text-sm", collapsed && "justify-center px-0");
  if (item.soon) {
    return (
      <div className={cn(base, "text-muted/55")} title={`${item.label} (em breve)`}>
        <Icon className="size-[18px] shrink-0" />
        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
        {!collapsed && <span className="text-xs">em breve</span>}
      </div>
    );
  }
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      onClick={onNavigate}
      title={collapsed ? item.label : item.hint}
      aria-current={active ? "page" : undefined}
      className={cn(base, "text-fg", active ? "font-medium" : "hover:bg-fill/60")}
    >
      {/* A seleção cinza desliza de um item para o outro, como na barra lateral do macOS */}
      {active && <motion.span layoutId={`nav-${layoutGroup}`} transition={uiTransition} className="absolute inset-0 rounded-[8px] bg-fill" />}
      <Icon className="relative size-[18px] shrink-0 text-primary-ink" />
      {!collapsed && <span className="relative flex-1 truncate">{item.label}</span>}
      {!collapsed && item.locked && <Lock className="relative size-3.5 text-muted" aria-label="bloqueada" />}
      {!collapsed && !item.locked && !!item.free && <span className="relative rounded-full bg-primary/12 px-1.5 text-[11px] leading-[18px] text-primary-ink">{item.free} grátis</span>}
    </NavLink>
  );
}

function Section({ title, collapsed, open, onToggle, note }: { title: string; collapsed: boolean; open?: boolean; onToggle?: () => void; note?: string }) {
  if (collapsed) return <div className="mx-auto my-3 h-px w-5 bg-line" />;
  if (onToggle) {
    return (
      <button type="button" onClick={onToggle} aria-expanded={open} className="mt-6 mb-1 flex w-full items-center gap-1 rounded-[6px] px-2.5 text-left text-xs font-semibold text-muted/80 hover:text-fg">
        <span className="flex-1">{title}</span>
        {note && !open && <span className="font-normal text-primary-ink">{note}</span>}
        <ChevronDown className={cn("size-3.5 transition-transform duration-200", !open && "-rotate-90")} />
      </button>
    );
  }
  return <p className="mt-6 mb-1 px-2.5 text-xs font-semibold text-muted/80">{title}</p>;
}

export function Sidebar({ collapsed, onToggle, onNavigate, layoutGroup = "desktop" }: {
  collapsed: boolean;
  onToggle?: () => void;
  onNavigate?: () => void;
  layoutGroup?: string;
}) {
  const { profile, access, toolById, plans, plan, radarPreview, setRadarPreview } = useApp();
  const { pathname, search } = useLocation();
  const radarAccess = useRadarAccess();
  const radarPlan = plans.filter((p) => p.active && p.radar).sort((a, b) => a.price_cents - b.price_cents)[0];

  const studio: Item[] = MENU_ORDER.map((id) => {
    const meta = TOOL_META[id];
    const tool = toolById(id);
    const a = access[id];
    return {
      to: meta.path,
      label: meta.menuLabel,
      icon: meta.icon,
      soon: !tool || !tool.enabled || tool.coming_soon,
      locked: a?.status === "locked",
      free: a?.status === "trial" ? a.trials_left : undefined,
      hint: a?.status === "trial" ? `${a.trials_left} ${a.trials_left === 1 ? "geração grátis" : "gerações grátis"}` : a?.status === "locked" ? PLAN_COPY.badge_locked : undefined,
    };
  });

  // Menu por tarefa (20/11/2026): quem tem o radar vê a mineração primeiro; as ferramentas ficam em "Criar com IA",
  // recolhidas para quem assina só o radar (abre sozinho quando a pessoa está numa ferramenta)
  const radarOnly = !!plan?.credits_unlock || radarPreview;
  const [toolsPref, setToolsPref] = useState<boolean | null>(() => { try { const v = localStorage.getItem(TOOLS_KEY); return v === null ? null : v === "1"; } catch { return null; } });
  const onTool = studio.some((it) => isActive(it.to, pathname, search));
  const toolsOpen = onTool || (toolsPref ?? !radarOnly);
  const toggleTools = () => {
    const next = !toolsOpen;
    setToolsPref(next);
    try { localStorage.setItem(TOOLS_KEY, next ? "1" : "0"); } catch { /* sem armazenamento */ }
  };
  const freeLeft = studio.filter((it) => !it.soon && it.free).length;

  const radarItems: Item[] = radarAccess
    ? [
      { to: "/radar", label: "Ofertas", icon: Radar, hint: "Todas as ofertas, painéis e filtros" },
      { to: "/radar?ver=lista", label: "Minha lista", icon: Bookmark, hint: "As ofertas que você acompanha" },
      { to: "/radar?ver=nichos", label: "Nichos", icon: Layers, hint: "Anúncios por nicho, leitura a leitura" },
    ]
    : [{ to: "/radar", label: "Radar de ofertas", icon: Radar, locked: true, hint: `Incluído a partir do plano ${radarPlan?.name ?? "com radar"}` }];
  const top: Item[] = [{ to: "/", label: "Início", icon: LayoutDashboard, hint: radarAccess ? "A mineração desta semana" : undefined }];
  const work: Item[] = [
    { to: "/ofertas", label: "Minhas ofertas", icon: Crosshair },
    { to: "/aprendizados", label: "Aprendizados", icon: BookMarked },
    { to: "/biblioteca", label: "Biblioteca", icon: Library },
  ];
  const account: Item[] = [
    { to: "/treinamentos", label: "Treinamentos", icon: GraduationCap },
    { to: "/configuracoes", label: "Configurações", icon: Settings },
  ];

  const render = (list: Item[]) => (
    <div className="space-y-px">
      {list.map((it) => (
        <NavItem key={it.to} item={it} collapsed={collapsed} active={isActive(it.to, pathname, search)} onNavigate={onNavigate} layoutGroup={layoutGroup} />
      ))}
    </div>
  );

  return (
    <aside className={cn("glass-bar flex h-full flex-col border-r border-line", collapsed ? "w-[68px]" : "w-[252px]")} aria-label="Menu principal">
      <div className={cn("flex h-[52px] items-center justify-between px-4", collapsed && "justify-center px-0")}>
        <Logo collapsed={collapsed} />
        {onToggle && !collapsed && (
          <button onClick={onToggle} className="rounded-[8px] p-1.5 text-muted hover:bg-fill hover:text-fg" aria-label="Recolher menu" title="Recolher menu">
            <ChevronsLeft className="size-4" />
          </button>
        )}
      </div>

      <nav className="scroll-thin flex-1 overflow-y-auto px-2.5 pt-1 pb-3">
        {onToggle && collapsed && (
          <button onClick={onToggle} className="mx-auto mb-2 flex rounded-[8px] p-1.5 text-muted hover:bg-fill hover:text-fg" aria-label="Expandir menu" title="Expandir menu">
            <ChevronsRight className="size-4" />
          </button>
        )}
        {render(top)}
        <Section title="Radar" collapsed={collapsed} />
        {render(radarItems)}
        <Section title="Sua oferta" collapsed={collapsed} />
        {render(work)}
        <Section title="Criar com IA" collapsed={collapsed} open={toolsOpen} onToggle={toggleTools} note={freeLeft ? `${freeLeft} grátis` : undefined} />
        {(toolsOpen || collapsed) && render(studio)}
        <Section title="Conta" collapsed={collapsed} />
        {render(account)}
        {profile?.role === "admin" && (
          <>
            <Section title="Operação" collapsed={collapsed} />
            {render([{ to: "/admin", label: "Administração", icon: Shield }])}
            {!collapsed && (
              <label className="mt-1 flex items-center gap-2.5 rounded-[8px] px-2.5 py-1.5 text-sm">
                <Lock className="size-[18px] shrink-0 text-primary-ink" />
                <span className="flex-1 leading-tight">Ver como cliente Radar<span className="block text-xs text-muted">1 uso por ferramenta</span></span>
                <Switch checked={radarPreview} onChange={setRadarPreview} label="Ver como cliente do Lança Radar" />
              </label>
            )}
          </>
        )}
      </nav>

      {profile && (
        <div className={cn("flex items-center gap-2.5 border-t border-line p-3", collapsed && "flex-col")}>
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#a8adb9] to-[#82868f] text-xs font-medium text-white">
            {initials(profile.full_name || profile.email)}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-sm font-medium">{profile.full_name || profile.email}</p>
              <p className="truncate text-xs text-muted">{profile.role === "admin" ? "Administrador" : "Cliente"}</p>
            </div>
          )}
          <button onClick={() => backend.signOut()} className="rounded-full p-1.5 text-muted hover:bg-fill hover:text-fg" aria-label="Sair" title="Sair">
            <LogOut className="size-4" />
          </button>
        </div>
      )}
    </aside>
  );
}
