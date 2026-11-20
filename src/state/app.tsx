import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { backend, type SessionUser } from "../lib/backend";
import { AppCtx, type AppState, type Theme } from "./appContext";
import { seedBranding } from "../lib/backend/seed";
import { setAvailableProviders } from "./models";
import type { Branding, CreditPack, Plan, Profile, Tool, ToolAccess } from "../lib/types";
import { darkVariant, onColor } from "../lib/brandColor";
import { previewAccess, readRadarPreview, writeRadarPreview, type RadarPreviewState } from "../lib/radarPreview";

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

// Aplica a marca (white label): cores, fonte de títulos e nome na aba
function applyBranding(b: Branding) {
  const root = document.documentElement;
  // A marca entra em --brand-*; o CSS escolhe a versão do tema (no escuro, uma marca escura é clareada)
  const dark = darkVariant(b.primary_color);
  root.style.setProperty("--brand-primary", b.primary_color);
  root.style.setProperty("--brand-on-primary", onColor(b.primary_color));
  root.style.setProperty("--brand-primary-dark", dark);
  root.style.setProperty("--brand-on-primary-dark", onColor(dark));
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
  const [preview, setPreview] = useState<RadarPreviewState | null>(null);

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
      const [prof, real] = await Promise.all([backend.getMyProfile(), backend.getMyAccess()]);
      let acc = real;
      // Admin com a prévia do Radar ligada: o acesso vem das gerações feitas desde que a prévia foi ligada
      const pv = prof?.role === "admin" ? readRadarPreview(u.id) : null;
      if (pv?.on) {
        const gens = await backend.listMyGenerations({ limit: 500 }).catch(() => []);
        acc = previewAccess(t, gens, pv.since);
      }
      setPreview(pv);
      setProfile(prof);
      setAccess(Object.fromEntries(acc.map((a) => [a.tool_id, a])));
      // Não trava a tela: o seletor de modelo se ajusta quando a resposta chegar
      backend.availableProviders().then(setAvailableProviders).catch(() => {});
    } else {
      setProfile(null);
      setAccess({});
      setPreview(null);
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

  const changePreview = useCallback((next: RadarPreviewState) => {
    if (!user) return;
    writeRadarPreview(user.id, next);
    refresh().catch(() => {});
  }, [user, refresh]);

  const value = useMemo<AppState>(() => ({
    ready, user, profile, branding, tools, plans, creditPacks, access, theme,
    plan: plans.find((p) => p.id === profile?.plan_id) ?? null,
    setTheme: setThemeState,
    refresh, refreshBranding,
    toolById: (id) => tools.find((t) => t.id === id),
    radarPreview: !!preview?.on,
    setRadarPreview: (on) => changePreview({ on, since: new Date().toISOString() }),
    resetRadarPreview: () => changePreview({ on: true, since: new Date().toISOString() }),
  }), [ready, user, profile, branding, tools, plans, creditPacks, access, theme, refresh, refreshBranding, preview, changePreview]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

