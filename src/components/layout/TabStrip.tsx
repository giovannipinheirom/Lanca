import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BookMarked, Crosshair, File, GraduationCap, LayoutDashboard, Library, Radar, Settings, Shield, X, type LucideIcon } from "lucide-react";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import { cn } from "../../lib/utils";
import { uiTransition } from "../../styles/motion";
import { useTabs } from "../../state/tabsContext";
import type { AppTab } from "../../lib/tabs";

type Icon = LucideIcon | React.ComponentType<{ className?: string }>;

// Mesmos nomes e ícones do menu lateral
const PAGES: Record<string, { label: string; icon: Icon }> = {
  "/": { label: "Início", icon: LayoutDashboard },
  "/ofertas": { label: "Minhas ofertas", icon: Crosshair },
  "/radar": { label: "Radar de ofertas", icon: Radar },
  "/aprendizados": { label: "Aprendizados", icon: BookMarked },
  "/biblioteca": { label: "Biblioteca", icon: Library },
  "/treinamentos": { label: "Treinamentos", icon: GraduationCap },
  "/configuracoes": { label: "Configurações", icon: Settings },
  "/admin": { label: "Administração", icon: Shield },
  ...Object.fromEntries(MENU_ORDER.map((id) => [TOOL_META[id].path, { label: TOOL_META[id].menuLabel, icon: TOOL_META[id].icon }])),
};

function describe(tab: AppTab): { label: string; icon: Icon } {
  const page = PAGES[tab.path];
  if (page) return { label: tab.title ?? page.label, icon: page.icon };
  if (tab.path.startsWith("/ofertas/")) return { label: tab.title ?? "Oferta", icon: Crosshair };
  if (tab.path.startsWith("/radar/")) return { label: tab.title ?? "Oferta do radar", icon: Radar };
  return { label: tab.title ?? tab.path, icon: File };
}

// Faixa de abas logo abaixo da barra do topo, no estilo das abas do Safari: cada tela aberta é uma aba, todas da
// mesma largura; clique volta para
// ela, o x (ou o botão do meio do mouse) fecha, e Alt + clique no x fecha todas as outras.
export function TabStrip({ className }: { className?: string }) {
  const tabs = useTabs();
  const reduced = useReducedMotion();
  if (!tabs || tabs.state.tabs.length === 0) return null;
  const { state, close, closeOthers } = tabs;
  // Faixa sempre visível (mesmo com uma aba) para a tela não pular quando a segunda abre
  const single = state.tabs.length === 1;
  const transition = reduced ? { duration: 0 } : uiTransition;

  return (
    <nav aria-label="Abas abertas" className={cn("scroll-none min-w-0 overflow-x-auto", className)}>
      <ul className="flex items-center gap-1 rounded-[10px] bg-fill/60 p-0.5">
        <AnimatePresence initial={false}>
          {state.tabs.map((tab) => {
            const { label, icon: Icon } = describe(tab);
            const active = tab.path === state.active;
            return (
              <motion.li
                key={tab.path}
                layout="position"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={transition}
                className="group relative flex min-w-[112px] flex-[1_1_0] xl:max-w-[260px]"
              >
                <Link
                  to={tab.path + tab.search}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); close(tab.path); } }}
                  className={cn(
                    "flex h-8 w-full min-w-0 items-center justify-center gap-2 rounded-[8px] px-7 text-[13px] transition-colors duration-200",
                    active ? "bg-surface font-medium text-fg shadow-[var(--shadow-hairline)]" : "text-muted hover:bg-fill/70 hover:text-fg",
                    single && "px-2.5",
                  )}
                >
                  <Icon className={cn("size-4 shrink-0", active ? "text-primary-ink" : "")} />
                  <span className="truncate">{label}</span>
                </Link>
                {!single && (
                  <button
                    type="button"
                    onClick={(e) => (e.altKey ? closeOthers(tab.path) : close(tab.path))}
                    aria-label={`Fechar ${label}`}
                    title="Fechar (Alt + clique fecha as outras)"
                    className={cn(
                      "absolute top-1/2 right-1.5 flex size-5 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-fill hover:text-fg focus-visible:opacity-100",
                      active ? "opacity-100" : "opacity-0 group-hover:opacity-100",
                    )}
                  >
                    <X className="size-3" />
                  </button>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
    </nav>
  );
}
