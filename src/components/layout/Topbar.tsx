import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Bell, Check, ChevronDown, Menu, Moon, Plus, Search, Sun } from "lucide-react";
import { useApp } from "../../state/appContext";
import { useAvailableModels, useModel } from "../../state/models";
import { DASHBOARD_ORDER, MENU_ORDER, TOOL_META } from "../../lib/catalog";
import { cn, initials } from "../../lib/utils";
import { Badge, Button, Kbd, Modal, Odometer } from "../ui";
import { CommandPalette } from "./CommandPalette";
import { NewOfferModal } from "../offers/NewOfferModal";

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOutside();
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [onOutside]);
  return ref;
}

const iconBtn = "flex size-9 items-center justify-center rounded-[var(--radius-control)] text-muted hover:bg-surface-2 hover:text-fg";
const menuPanel = "pop-in absolute right-0 z-40 mt-2 rounded-[var(--radius-panel)] border border-line bg-surface p-1.5 shadow-[var(--shadow-float)]";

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
  const kindLabel = { image: "Imagem", text: "Texto", video: "Vídeo" }[kind];

  return (
    <div ref={ref} className="relative hidden md:block">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 text-sm hover:border-line-strong"
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`Modelo de ${kindLabel.toLowerCase()} usado nesta tela`}
      >
        <span className="font-mono text-xs text-muted">{kindLabel}</span>
        <span className="h-3.5 w-px bg-line" />
        <span className="max-w-28 truncate font-medium xl:max-w-40">{current.label}</span>
        <ChevronDown className="size-3.5 text-muted" />
      </button>
      {open && (
        <div className={cn(menuPanel, "w-72")} role="listbox" aria-label="Modelos de IA">
          {groups.map((g) => (
            <div key={g} className="mb-1 last:mb-0">
              <p className="px-2 pt-1.5 pb-1 font-mono text-xs text-muted">{g}</p>
              {models.filter((m) => m.group === g).map((m) => (
                <button
                  key={m.id}
                  role="option"
                  aria-selected={m.id === current.id}
                  onClick={() => { setModel(m.id); setOpen(false); }}
                  className={cn("flex h-9 w-full items-center gap-2 rounded-[var(--radius-control)] px-2 text-left text-sm hover:bg-surface-2", m.id === current.id && "bg-surface-2")}
                >
                  <span className="flex-1">{m.label}</span>
                  {m.tag && <Badge tone={m.tag === "Recomendado" ? "brand" : "neutral"}>{m.tag}</Badge>}
                  <Check className={cn("size-4", m.id === current.id ? "text-fg" : "invisible")} />
                </button>
              ))}
            </div>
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
      <button onClick={() => setOpen((o) => !o)} className={iconBtn} aria-label="Notificações" aria-expanded={open}>
        <Bell className="size-[18px]" />
      </button>
      {open && (
        <div className={cn(menuPanel, "w-72 p-4")}>
          <p className="font-display text-base font-bold">Notificações</p>
          <p className="mt-1.5 text-sm text-muted">Nada novo. Gerações concluídas e atualizações do radar aparecem aqui.</p>
        </div>
      )}
    </div>
  );
}

export function NewProjectModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { toolById, access } = useApp();
  return (
    <Modal open={open} onClose={onClose} title="Criar com uma ferramenta" wide>
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-control)] border border-line bg-line sm:grid-cols-3">
        {[...DASHBOARD_ORDER, "fotos" as const].map((id) => {
          const meta = TOOL_META[id];
          const tool = toolById(id);
          const Icon = meta.icon;
          const soon = !tool?.enabled || tool?.coming_soon;
          const a = access[id];
          return (
            <button
              key={id}
              disabled={soon}
              onClick={() => { navigate(meta.path); onClose(); }}
              className="flex items-center gap-3 bg-surface p-3 text-left hover:bg-surface-2 disabled:opacity-50"
            >
              <Icon className="size-5 shrink-0" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{tool?.name ?? meta.menuLabel}</span>
                <span className="block font-mono text-xs text-muted">
                  {soon ? "em breve" : a?.status === "locked" ? "bloqueada" : a?.status === "trial" ? `${a.trials_left} grátis` : `${tool?.credit_cost ?? 1} crédito${(tool?.credit_cost ?? 1) === 1 ? "" : "s"}/uso`}
                </span>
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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [offerOpen, setOfferOpen] = useState(false);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-line bg-bg/92 px-3 backdrop-blur-sm md:px-5">
      <button onClick={onMenu} className={cn(iconBtn, "lg:hidden")} aria-label="Abrir menu">
        <Menu className="size-5" />
      </button>

      <button
        onClick={() => setPaletteOpen(true)}
        className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-2.5 text-left text-sm text-muted hover:border-line-strong md:max-w-sm"
        aria-label="Abrir paleta de comandos"
      >
        <Search className="size-4 shrink-0" />
        <span className="flex-1 truncate">Buscar ou executar</span>
        <Kbd className="hidden sm:inline">{isMac ? "⌘ K" : "Ctrl K"}</Kbd>
      </button>

      <div className="ml-auto flex items-center gap-1 md:gap-1.5">
        <ModelSelector />
        {profile && plan && !plan.byok && (
          <button
            onClick={() => navigate("/configuracoes?aba=plano")}
            className="hidden h-9 items-center gap-2 rounded-[var(--radius-control)] px-2.5 text-sm hover:bg-surface-2 sm:flex"
            title="Saldo de créditos"
          >
            <span className="text-muted">Créditos</span>
            <Odometer value={profile.credits} className="font-medium text-fg" />
          </button>
        )}
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className={iconBtn}
          aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema escuro"}
          title={theme === "dark" ? "Tema claro" : "Tema escuro"}
        >
          {theme === "dark" ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
        </button>
        <Notifications />
        <Button size="sm" onClick={() => setNewOpen(true)} className="hidden sm:inline-flex" aria-label="Criar">
          <Plus className="size-4" /> <span className="hidden xl:inline">Criar</span>
        </Button>
        {profile && (
          <button
            onClick={() => navigate("/configuracoes")}
            className="ml-1 flex size-9 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-2 font-mono text-xs font-medium hover:border-line-strong"
            aria-label="Minha conta"
            title="Minha conta"
          >
            {initials(profile.full_name || profile.email)}
          </button>
        )}
      </div>
      <NewProjectModal open={newOpen} onClose={() => setNewOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNewOffer={() => setOfferOpen(true)} />
      <NewOfferModal open={offerOpen} onClose={() => setOfferOpen(false)} />
    </header>
  );
}
