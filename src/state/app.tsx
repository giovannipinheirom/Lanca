import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { backend, type SessionUser } from "../lib/backend";
import { AppCtx, type AppState, type Theme } from "./appContext";
import { seedBranding } from "../lib/backend/seed";
import { setAvailableProviders } from "./models";
import type { Branding, CreditPack, Plan, Profile, Tool, ToolAccess } from "../lib/types";

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem("hubia-theme");
    if (saved === "light" || saved === "dark") return saved;
  } catch { /* sem armazenamento */ }
  // Sem escolha salva: segue o tema do sistema
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// Fonte padrão de fábrica: a do sistema nos aparelhos Apple (San Francisco) e Inter, que já vem com o app,
// nos outros. As demais fontes de título são buscadas no Google Fonts.
const SYSTEM_FONT = "Inter";
const SELF_HOSTED_FONTS = ["Cabinet Grotesk"]; // @font-face em src/index.css
const SYSTEM_STACK = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter Variable"';

// Texto sobre a cor de destaque: quase preto ou branco, o que der mais contraste (WCAG)
function onColor(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#ffffff";
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(m[1].slice(i, i + 2), 16) / 255));
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const ink = (L + 0.05) / (0.0122 + 0.05); // contraste contra #1d1d1f
  const paper = (1 + 0.05) / (L + 0.05); // contraste contra #ffffff
  return ink > paper ? "#1d1d1f" : "#ffffff";
}

// Aplica a marca (white label): cores, fonte de títulos e nome na aba
function applyBranding(b: Branding) {
  const root = document.documentElement;
  root.style.setProperty("--primary", b.primary_color);
  root.style.setProperty("--on-primary", onColor(b.primary_color));
  root.style.setProperty("--accent", b.accent_color);
  const system = b.font_display === SYSTEM_FONT;
  root.style.setProperty("--font-brand", system ? SYSTEM_STACK : `"${b.font_display}"`);
  document.title = b.app_name;
  const id = "brand-font";
  if (system || SELF_HOSTED_FONTS.includes(b.font_display)) {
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

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

