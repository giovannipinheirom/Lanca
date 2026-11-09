import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { backend, type SessionUser } from "../lib/backend";
import { seedBranding } from "../lib/backend/seed";
import { setAvailableProviders } from "./models";
import type { Branding, CreditPack, Plan, Profile, Tool, ToolAccess, ToolId } from "../lib/types";

type Theme = "light" | "dark";

interface AppState {
  ready: boolean;
  user: SessionUser | null;
  profile: Profile | null;
  plan: Plan | null;
  branding: Branding;
  tools: Tool[];
  plans: Plan[];
  creditPacks: CreditPack[];
  access: Record<string, ToolAccess>;
  theme: Theme;
  setTheme: (t: Theme) => void;
  refresh: () => Promise<void>;
  refreshBranding: () => Promise<void>;
  toolById: (id: ToolId) => Tool | undefined;
}

const Ctx = createContext<AppState | null>(null);

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem("hubia-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* sem armazenamento */ }
  // Sem escolha salva: segue o tema do sistema
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// Fontes que já vêm com o app (src/index.css); as outras são buscadas no Google Fonts
const SELF_HOSTED_FONTS = ["Cabinet Grotesk"];

// Texto sobre a cor de destaque: grafite ou papel, o que der mais contraste (WCAG)
function onColor(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#0e0e0c";
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(m[1].slice(i, i + 2), 16) / 255));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const ink = (L + 0.05) / (0.0045 + 0.05); // contraste contra #0e0e0c
  const paper = (0.857 + 0.05) / (L + 0.05); // contraste contra #f1efe9
  return ink >= paper ? "#0e0e0c" : "#f1efe9";
}

// Aplica a marca (white label): cores, fonte de títulos e nome na aba
function applyBranding(b: Branding) {
  const root = document.documentElement;
  root.style.setProperty("--primary", b.primary_color);
  root.style.setProperty("--on-primary", onColor(b.primary_color));
  root.style.setProperty("--accent", b.accent_color);
  root.style.setProperty("--font-brand", `"${b.font_display}"`);
  document.title = b.app_name;
  const id = "brand-font";
  if (SELF_HOSTED_FONTS.includes(b.font_display)) {
    document.getElementById(id)?.remove();
    return;
  }
  const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(b.font_display)}:wght@400;600;700;800&display=swap`;
  let link = document.getElementById(id) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }
  if (link.href !== href) link.href = href;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [branding, setBranding] = useState<Branding>(seedBranding);
  const [tools, setTools] = useState<Tool[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [creditPacks, setCreditPacks] = useState<CreditPack[]>([]);
  const [access, setAccess] = useState<Record<string, ToolAccess>>({});
  const [theme, setThemeState] = useState<Theme>(readTheme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    try { localStorage.setItem("hubia-theme", theme); } catch { /* sem armazenamento */ }
  }, [theme]);

  const refreshBranding = useCallback(async () => {
    const b = await backend.getBranding();
    setBranding(b);
    applyBranding(b);
  }, []);

  const refresh = useCallback(async () => {
    const [t, p, c] = await Promise.all([backend.listTools(), backend.listPlans(), backend.listCreditPacks().catch(() => [])]);
    setTools(t);
    setPlans(p);
    setCreditPacks(c);
    const u = await backend.getSessionUser();
    setUser(u);
    if (u) {
      const [prof, acc] = await Promise.all([backend.getMyProfile(), backend.getMyAccess()]);
      setProfile(prof);
      setAccess(Object.fromEntries(acc.map((a) => [a.tool_id, a])));
      // Não trava a tela: o seletor de modelo se ajusta quando a resposta chegar
      backend.availableProviders().then(setAvailableProviders).catch(() => {});
    } else {
      setProfile(null);
      setAccess({});
    }
  }, []);

  useEffect(() => {
    applyBranding(seedBranding);
    Promise.all([refreshBranding(), refresh()])
      .catch(() => { /* telas mostram o erro ao tentar de novo */ })
      .finally(() => setReady(true));
    return backend.onAuthChange(() => {
      refresh().catch(() => {});
    });
  }, [refresh, refreshBranding]);

  const value = useMemo<AppState>(() => ({
    ready, user, profile, branding, tools, plans, creditPacks, access, theme,
    plan: plans.find((p) => p.id === profile?.plan_id) ?? null,
    setTheme: setThemeState,
    refresh, refreshBranding,
    toolById: (id) => tools.find((t) => t.id === id),
  }), [ready, user, profile, branding, tools, plans, creditPacks, access, theme, refresh, refreshBranding]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp fora do AppProvider");
  return v;
}
