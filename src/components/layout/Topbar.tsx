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
import { backend } from "../../lib/backend";
import { computeRadarOffers, fmtDay } from "../../lib/radar";
import { interestNicheAlerts, nicheTrends, watchChanges, watchSummary, type WatchChange } from "../../lib/radarInsights";
import { hasNewReading, radarSeen } from "../../lib/radarSeen";
import { useRadarAccess } from "../../state/useRadarAccess";
import { radarOfferHref } from "../../state/useRadarData";
import { TabStrip } from "./TabStrip";

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOutside();
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [onOutside]);
  return ref;
}

const iconBtn = "flex size-9 items-center justify-center rounded-full text-fg/80 hover:bg-fill hover:text-fg";
// Menus flutuantes usam o material translúcido, como os menus do macOS
const menuPanel = "glass pop-in absolute right-0 z-40 mt-2 origin-top-right rounded-[14px] p-1.5 shadow-[var(--shadow-float)]";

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
        className="flex h-9 items-center gap-2 rounded-full bg-fill px-3.5 text-sm hover:brightness-95"
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`Modelo de ${kindLabel.toLowerCase()} usado nesta tela`}
      >
        <span className="text-xs text-muted">{kindLabel}</span>
        <span className="h-3.5 w-px bg-line-strong" />
        <span className="max-w-28 truncate font-medium xl:max-w-40">{current.label}</span>
        <ChevronDown className="size-3.5 text-muted" />
      </button>
      {open && (
        <div className={cn(menuPanel, "w-72")} role="listbox" aria-label="Modelos de IA">
          {groups.map((g) => (
            <div key={g} className="mb-1 last:mb-0">
              <p className="px-2.5 pt-1.5 pb-1 text-xs font-semibold text-muted">{g}</p>
              {models.filter((m) => m.group === g).map((m) => (
                <button
                  key={m.id}
                  role="option"
                  aria-selected={m.id === current.id}
                  onClick={() => { setModel(m.id); setOpen(false); }}
                  className={cn("flex h-9 w-full items-center gap-2 rounded-[8px] px-2.5 text-left text-sm hover:bg-fill", m.id === current.id && "bg-fill")}
                >
                  <span className="flex-1">{m.label}</span>
                  {m.tag && <Badge tone={m.tag === "Recomendado" ? "brand" : "neutral"}>{m.tag}</Badge>}
                  <Check className={cn("size-4", m.id === current.id ? "text-primary-ink" : "invisible")} />
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Sino: mineração nova desde a última visita ao radar e o que mudou nas ofertas da Minha lista (16/11/2026)
function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(() => setOpen(false));
  const access = useRadarAccess();
  const navigate = useNavigate();
  const [last, setLast] = useState<string | null>(null);
  const [changes, setChanges] = useState<WatchChange[] | null>(null);
  const [nicheAlerts, setNicheAlerts] = useState<string[]>([]);
  const { profile } = useApp();
  const interest = profile?.nichos_interesse;
  useEffect(() => { backend.radarStatus().then((st) => setLast(st.last_date)).catch(() => {}); }, []);
  const fresh = access && hasNewReading(last, radarSeen());
  useEffect(() => {
    if (!open || !access || changes) return;
    Promise.all([backend.listRadarSnapshots(), backend.listRadarWatch()])
      .then(([sn, w]) => {
        const offers = computeRadarOffers(sn);
        setChanges(watchChanges(offers, w).filter((c) => c.kind !== "estavel"));
        setNicheAlerts(interestNicheAlerts(nicheTrends(sn, offers).niches, interest ?? []));
      })
      .catch(() => setChanges([]));
  }, [open, access, changes, interest]);
  const go = (to: string) => { setOpen(false); navigate(to); };
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className={cn(iconBtn, "relative")} aria-label={fresh ? "Notificações: mineração nova" : "Notificações"} aria-expanded={open}>
        <Bell className="size-[18px]" />
        {fresh && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-[var(--bg)]" aria-hidden="true" />}
      </button>
      {open && (
        <div className={cn(menuPanel, "w-80 p-4")}>
          <p className="font-display text-base font-bold">Notificações</p>
          {!access ? (
            <p className="mt-1.5 text-sm text-muted">Nada novo. Gerações concluídas e atualizações do radar aparecem aqui.</p>
          ) : (
            <div className="mt-2 space-y-3 text-sm">
              {fresh && last && (
                <button onClick={() => go("/radar")} className="block w-full rounded-[10px] bg-primary/8 p-3 text-left hover:bg-primary/12">
                  <span className="font-medium">Mineração nova: {fmtDay(last, { weekday: "long", day: "numeric", month: "long" })}</span>
                  <span className="block text-muted">Veja as 3 da semana e o que subiu.</span>
                </button>
              )}
              {nicheAlerts.length > 0 && (
                <div>
                  <p className="font-medium">Seus nichos na última leitura</p>
                  <ul className="mt-1 space-y-0.5 text-muted">{nicheAlerts.slice(0, 4).map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              )}
              {changes === null ? (
                <p className="text-muted">Carregando…</p>
              ) : changes.length ? (
                <>
                  <p className="font-medium">{watchSummary(changes)}</p>
                  <ul className="space-y-1">
                    {changes.slice(0, 6).map((c) => (
                      <li key={c.offer_key}>
                        <button onClick={() => go(radarOfferHref(c.offer_key))} className={cn("text-left hover:underline", c.kind === "subiu" ? "text-primary-ink" : c.kind === "sumiu" || c.kind === "caiu" ? "text-danger" : "")}>{c.text}</button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                !fresh && !nicheAlerts.length && <p className="text-muted">Nada novo. Salve ofertas na Minha lista do radar para saber o que cada uma fez a cada mineração.</p>
              )}
            </div>
          )}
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
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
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
              className="press flex items-center gap-3 rounded-[14px] bg-fill/60 p-3.5 text-left hover:bg-fill disabled:opacity-45"
            >
              <Icon className="size-5 shrink-0 text-primary-ink" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{tool?.name ?? meta.menuLabel}</span>
                <span className="block text-xs text-muted">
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
    <header className="glass-bar hairline-b sticky top-0 z-30 shrink-0">
      <div className="flex h-[52px] items-center gap-2 px-3 md:px-6">
      <button onClick={onMenu} className={cn(iconBtn, "lg:hidden")} aria-label="Abrir menu">
        <Menu className="size-5" />
      </button>

      <button
        onClick={() => setPaletteOpen(true)}
        className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-[10px] bg-fill px-3 text-left text-sm text-muted hover:brightness-95 md:max-w-xs"
        aria-label="Abrir paleta de comandos"
      >
        <Search className="size-4 shrink-0" />
        <span className="flex-1 truncate">Buscar</span>
        <Kbd className="hidden sm:inline">{isMac ? "⌘ K" : "Ctrl K"}</Kbd>
      </button>


      <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-1.5">
        <ModelSelector />
        {profile && plan && !plan.byok && (
          <button
            onClick={() => navigate("/configuracoes?aba=plano")}
            className="hidden h-9 items-center gap-2 rounded-full px-3 text-sm hover:bg-fill sm:flex"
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
            className="press ml-1 flex size-8 items-center justify-center rounded-full bg-gradient-to-b from-[#a8adb9] to-[#82868f] text-xs font-medium text-white"
            aria-label="Minha conta"
            title="Minha conta"
          >
            {initials(profile.full_name || profile.email)}
          </button>
        )}
      </div>
      </div>
      {/* Abas das telas abertas, numa linha própria logo abaixo da barra (como a barra de abas do Safari) */}
      <TabStrip className="hidden px-3 pb-2 md:block md:px-6" />
      <NewProjectModal open={newOpen} onClose={() => setNewOpen(false)} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} onNewOffer={() => setOfferOpen(true)} />
      <NewOfferModal open={offerOpen} onClose={() => setOfferOpen(false)} />
    </header>
  );
}
