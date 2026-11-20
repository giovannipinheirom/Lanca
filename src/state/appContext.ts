import { createContext, useContext } from "react";
import type { SessionUser } from "../lib/backend";
import type { Branding, CreditPack, Plan, Profile, Tool, ToolAccess, ToolId } from "../lib/types";

// Contexto do estado global e o hook useApp, separados do AppProvider (state/app.tsx): um arquivo que exporta
// componente e hook juntos quebra a recarga a quente ("useApp fora do AppProvider" depois de editar).

export type Theme = "light" | "dark";

export interface AppState {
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
  // Admin vendo como cliente do Lança Radar: 1 uso por ferramenta de IA, depois o cadeado (src/lib/radarPreview.ts)
  radarPreview: boolean;
  setRadarPreview: (on: boolean) => void;
  resetRadarPreview: () => void;
}

export const AppCtx = createContext<AppState | null>(null);

export function useApp() {
  const v = useContext(AppCtx);
  if (!v) throw new Error("useApp fora do AppProvider");
  return v;
}
