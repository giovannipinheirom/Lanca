import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, Check, ChevronDown, Coins, Cpu, Menu, Moon, Plus, Search, Sun } from "lucide-react";
import { useApp } from "../../state/app";
import { useAvailableModels, useModel } from "../../state/models";
import { DASHBOARD_ORDER, MENU_ORDER, TOOL_META } from "../../lib/catalog";
import { cn, initials } from "../../lib/utils";
import { Badge, Modal } from "../ui";

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOutside();
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [onOutside]);
  return ref;
}

function ModelSelector() {
  const { pathname } = useLocation();
  const meta = MENU_ORDER.map((id) => TOOL_META[id]).find((m) => pathname.startsWith(m.path));
  const kind = meta?.modelKind ?? "image";
  const [model, setModel] = useModel(kind);
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const models = useAvailableModels(kind);
  const current = models.find((m) => m.id === model) ?? models[0];
  const groups = [...new Set(models.map((m) => m.group))];

  return (
    <div ref={ref} className="relative hidden md:block">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm hover:bg-surface-2"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <Cpu className="size-4 text-muted" />
        <span className="max-w-28 truncate font-medium xl:max-w-40">{current.label}</span>
        <span className="size-1.5 rounded-full bg-success" />
        <ChevronDown className="size-3.5 text-muted" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-line bg-surface p-2 shadow-xl" role="listbox">
          {groups.map((g) => (
            <div key={g} className="mb-1 last:mb-0">
              <p className="px-2 pt-1 pb-1 text-[10px] font-semibold tracking-[0.15em] text-muted uppercase">{g}</p>
              {models.filter((m) => m.group === g).map((m) => (
                <button
                  key={m.id}
                  role="option"
                  aria-selected={m.id === current.id}
                  onClick={() => { setModel(m.id); setOpen(false); }}
                  className={cn("flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-surface-2", m.id === current.id && "bg-primary/5")}
                >
                  <span className="flex-1">{m.label}</span>
                  {m.tag && <Badge tone={m.tag === "Legado" ? "neutral" : "brand"}>{m.tag}</Badge>}
                  {m.id === current.id && <Check className="size-4 text-primary" />}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Busca rápida (Ctrl/⌘ + K) pelas ferramentas e telas
function SearchBox() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ref = useClickOutside(() => setOpen(false));

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const entries = useMemo(() => [
    { label: "Dashboard", to: "/" },
    { label: "Biblioteca", to: "/biblioteca" },
    ...MENU_ORDER.map((id) => ({ label: TOOL_META[id].menuLabel, to: TOOL_META[id].path })),
    { label: "Treinamentos", to: "/treinamentos" },
    { label: "Configurações", to: "/configuracoes" },
    { label: "Planos e créditos", to: "/configuracoes?aba=plano" },
    { label: "Chaves de API", to: "/configuracoes?aba=api" },
  ], []);
  const results = entries.filter((e) => e.label.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8);

  const go = (to: string) => { navigate(to); setQ(""); setOpen(false); inputRef.current?.blur(); };

  return (
    <div ref={ref} className="relative min-w-[140px] flex-1 max-w-xl">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
      <input
        ref={inputRef}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === "Enter" && results[0] && go(results[0].to)}
        placeholder="Buscar modelos, projetos, templates..."
        className="h-10 w-full rounded-xl border border-line bg-surface-2 pr-14 pl-9 text-sm outline-none placeholder:text-muted/70 focus:border-primary focus:bg-surface"
        aria-label="Buscar"
      />
      <kbd className="absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-md border border-line bg-surface px-1.5 text-[10px] text-muted sm:block">Ctrl K</kbd>
      {open && q && (
        <div className="absolute z-40 mt-2 w-full rounded-2xl border border-line bg-surface p-1.5 shadow-xl">
          {results.length === 0 && <p className="px-3 py-2 text-sm text-muted">Nada encontrado</p>}
          {results.map((r) => (
            <button key={r.to} onClick={() => go(r.to)} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2">
              {r.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg" aria-label="Notificações">
        <Bell className="size-[18px]" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-72 rounded-2xl border border-line bg-surface p-4 shadow-xl">
          <p className="font-display text-sm font-semibold">Notificações</p>
          <p className="mt-2 text-sm text-muted">Você está em dia. Avisos de gerações concluídas aparecem aqui.</p>
        </div>
      )}
    </div>
  );
}

export function NewProjectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { toolById } = useApp();
  return (
    <Modal open={open} onClose={onClose} title="Novo projeto" wide>
      <p className="mb-4 text-sm text-muted">Escolha a ferramenta para começar.</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[...DASHBOARD_ORDER, "fotos" as const].map((id) => {
          const meta = TOOL_META[id];
          const tool = toolById(id);
          const Icon = meta.icon;
          const soon = !tool?.enabled || tool?.coming_soon;
          return (
            <button
              key={id}
              disabled={soon}
              onClick={() => { navigate(meta.path); onClose(); }}
              className="flex items-center gap-3 rounded-xl border border-line p-3 text-left text-sm hover:border-primary/40 hover:bg-surface-2 disabled:opacity-50"
            >
              <span className="flex size-9 items-center justify-center rounded-lg text-white" style={{ background: meta.color }}>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{tool?.name ?? meta.menuLabel}</span>
                {soon && <span className="text-xs text-muted">Em breve</span>}
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { theme, setTheme, profile, plan } = useApp();
  const navigate = useNavigate();
  const [newOpen, setNewOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line bg-bg/80 px-4 backdrop-blur md:gap-3 md:px-6">
      <button onClick={onMenu} className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 lg:hidden" aria-label="Abrir menu">
        <Menu className="size-5" />
      </button>
      <SearchBox />
      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <ModelSelector />
        {profile && plan && !plan.byok && (
          <button
            onClick={() => navigate("/configuracoes?aba=plano")}
            className="hidden h-10 items-center gap-1.5 rounded-xl px-3 text-sm text-muted hover:bg-surface-2 sm:flex"
            title="Seus créditos"
          >
            <Coins className="size-4 text-warning" />
            <span className="font-medium text-fg">{profile.credits.toLocaleString("pt-BR")}</span>
          </button>
        )}
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="flex size-10 items-center justify-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg"
          aria-label={theme === "dark" ? "Modo claro" : "Modo escuro"}
        >
          {theme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
        </button>
        <Notifications />
        <button
          onClick={() => setNewOpen(true)}
          className="bg-brand hidden h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-white shadow-md shadow-primary/25 hover:brightness-110 sm:flex xl:px-4"
          aria-label="Novo projeto"
        >
          <Plus className="size-4" /> <span className="hidden xl:inline">Novo projeto</span>
        </button>
        {profile && (
          <button
            onClick={() => navigate("/configuracoes")}
            className="bg-brand flex size-10 items-center justify-center rounded-full text-xs font-bold text-white"
            aria-label="Minha conta"
          >
            {initials(profile.full_name || profile.email)}
          </button>
        )}
      </div>
      <NewProjectModal open={newOpen} onClose={() => setNewOpen(false)} />
    </header>
  );
}
