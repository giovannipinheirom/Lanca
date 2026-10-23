import { NavLink } from "react-router-dom";
import {
  ChevronsLeft, ChevronsRight, FolderOpen, GraduationCap, Home, Library, Lock, LogOut, Settings, Shield, Brush, type LucideIcon,
} from "lucide-react";
import { useApp } from "../../state/app";
import { backend } from "../../lib/backend";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import { cn, initials } from "../../lib/utils";
import { Logo } from "../Logo";

interface Item {
  to: string;
  label: string;
  icon: LucideIcon;
  soon?: boolean;
  locked?: boolean;
}

function NavItem({ item, collapsed, onNavigate }: { item: Item; collapsed: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  if (item.soon) {
    return (
      <div className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted/60", collapsed && "justify-center px-0")} title={`${item.label} (em breve)`}>
        <Icon className="size-[18px] shrink-0" />
        {!collapsed && (
          <>
            <span className="flex-1 truncate">{item.label}</span>
            <span className="text-[9px] font-semibold tracking-wider uppercase">Em breve</span>
          </>
        )}
      </div>
    );
  }
  return (
    <NavLink
      to={item.to}
      end={item.to === "/"}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          "relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
          collapsed && "justify-center px-0",
          isActive
            ? "bg-primary/10 font-medium text-primary before:absolute before:top-1.5 before:bottom-1.5 before:-left-3 before:w-1 before:rounded-r-full before:bg-primary"
            : "text-muted hover:bg-surface-2 hover:text-fg",
        )
      }
    >
      <Icon className="size-[18px] shrink-0" />
      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
      {!collapsed && item.locked && <Lock className="size-3.5 opacity-60" />}
    </NavLink>
  );
}

function Section({ title, collapsed }: { title: string; collapsed: boolean }) {
  if (collapsed) return <div className="mx-auto my-3 h-px w-6 bg-line" />;
  return <p className="mt-5 mb-1.5 px-3 text-[10px] font-semibold tracking-[0.18em] text-muted/70 uppercase">{title}</p>;
}

export function Sidebar({ collapsed, onToggle, onNavigate }: { collapsed: boolean; onToggle?: () => void; onNavigate?: () => void }) {
  const { profile, access, toolById } = useApp();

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
    };
  });

  const account: Item[] = [
    { to: "/projetos", label: "Projetos", icon: FolderOpen, soon: true },
    { to: "/treinamentos", label: "Treinamentos", icon: GraduationCap },
    { to: "/marca", label: "Marca", icon: Brush, soon: true },
    { to: "/configuracoes", label: "Configurações", icon: Settings },
  ];

  return (
    <aside className={cn("flex h-full flex-col border-r border-line bg-surface", collapsed ? "w-[76px]" : "w-64")}>
      <div className={cn("flex h-16 items-center justify-between px-4", collapsed && "justify-center px-0")}>
        <Logo collapsed={collapsed} />
        {onToggle && !collapsed && (
          <button onClick={onToggle} className="rounded-lg p-1 text-muted hover:bg-surface-2" aria-label="Recolher menu">
            <ChevronsLeft className="size-4" />
          </button>
        )}
      </div>

      <nav className="scroll-thin flex-1 overflow-y-auto px-3 pb-4">
        {onToggle && collapsed && (
          <button onClick={onToggle} className="mx-auto mb-2 flex rounded-lg p-1 text-muted hover:bg-surface-2" aria-label="Expandir menu">
            <ChevronsRight className="size-4" />
          </button>
        )}
        <div className="space-y-0.5">
          <NavItem item={{ to: "/", label: "Dashboard", icon: Home }} collapsed={collapsed} onNavigate={onNavigate} />
          <NavItem item={{ to: "/biblioteca", label: "Biblioteca", icon: Library }} collapsed={collapsed} onNavigate={onNavigate} />
        </div>
        <Section title="Estúdio IA" collapsed={collapsed} />
        <div className="space-y-0.5">
          {studio.map((it) => <NavItem key={it.to} item={it} collapsed={collapsed} onNavigate={onNavigate} />)}
        </div>
        <Section title="Conta" collapsed={collapsed} />
        <div className="space-y-0.5">
          {account.map((it) => <NavItem key={it.to} item={it} collapsed={collapsed} onNavigate={onNavigate} />)}
        </div>
        {profile?.role === "admin" && (
          <>
            <Section title="Operação" collapsed={collapsed} />
            <NavItem item={{ to: "/admin", label: "Administração", icon: Shield }} collapsed={collapsed} onNavigate={onNavigate} />
          </>
        )}
      </nav>

      {profile && (
        <div className={cn("flex items-center gap-3 border-t border-line p-3", collapsed && "flex-col")}>
          <div className="bg-brand flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
            {initials(profile.full_name || profile.email)}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{profile.full_name || profile.email}</p>
              <p className="truncate text-xs text-muted">{profile.role === "admin" ? "Administrador" : "Cliente"}</p>
            </div>
          )}
          <button onClick={() => backend.signOut()} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Sair" title="Sair">
            <LogOut className="size-4" />
          </button>
        </div>
      )}
    </aside>
  );
}
