// Abas do app, como num navegador: cada tela aberta vira uma aba e a pessoa volta para ela com um clique.
// Lógica pura (testada em tabs.test.ts); a faixa de abas fica em components/layout/TabStrip.tsx.

export interface AppTab {
  /** Caminho da tela (sem a busca): identifica a aba. Abrir de novo a mesma tela só foca a aba. */
  path: string;
  /** Busca atual da tela (?aba=plano...), para voltar exatamente onde estava */
  search: string;
  /** Nome dado pela própria tela (ex.: nome da oferta); sem ele, vale o nome do menu */
  title?: string;
  /** Ordem de uso, para fechar a menos usada quando passar do limite */
  used: number;
}

export interface TabsState {
  tabs: AppTab[];
  active: string | null;
  clock: number;
}

export const MAX_TABS = 10;
export const emptyTabs: TabsState = { tabs: [], active: null, clock: 0 };

// Abre (ou foca) a aba da tela visitada. Aba nova entra logo depois da ativa, como no navegador.
export function visitTab(s: TabsState, path: string, search = ""): TabsState {
  const clock = s.clock + 1;
  const existing = s.tabs.find((t) => t.path === path);
  if (existing) {
    if (s.active === path && existing.search === search) return s;
    return { clock, active: path, tabs: s.tabs.map((t) => (t.path === path ? { ...t, search, used: clock } : t)) };
  }
  const at = s.active ? s.tabs.findIndex((t) => t.path === s.active) + 1 : s.tabs.length;
  let tabs = [...s.tabs.slice(0, at), { path, search, used: clock }, ...s.tabs.slice(at)];
  while (tabs.length > MAX_TABS) {
    const oldest = tabs.filter((t) => t.path !== path).reduce((a, b) => (b.used < a.used ? b : a));
    tabs = tabs.filter((t) => t !== oldest);
  }
  return { clock, active: path, tabs };
}

// Fecha a aba. Se era a ativa, a próxima passa a ser a da direita (ou a da esquerda, se era a última);
// `next` diz para onde navegar. A última aba não fecha: sempre sobra uma tela aberta.
export function closeTab(s: TabsState, path: string): { state: TabsState; next: string | null } {
  const i = s.tabs.findIndex((t) => t.path === path);
  if (i < 0 || s.tabs.length <= 1) return { state: s, next: null };
  const tabs = s.tabs.filter((t) => t.path !== path);
  if (s.active !== path) return { state: { ...s, tabs }, next: null };
  const n = tabs[Math.min(i, tabs.length - 1)];
  return { state: { ...s, tabs, active: n.path }, next: n.path + n.search };
}

// Fecha todas menos uma
export function closeOthers(s: TabsState, path: string): TabsState {
  const keep = s.tabs.find((t) => t.path === path);
  return keep ? { ...s, tabs: [keep], active: path } : s;
}

export function setTabTitle(s: TabsState, path: string, title: string | undefined): TabsState {
  if (!s.tabs.some((t) => t.path === path && t.title !== title)) return s;
  return { ...s, tabs: s.tabs.map((t) => (t.path === path ? { ...t, title } : t)) };
}

// Lê o que veio do armazenamento do navegador sem confiar no formato
export function parseTabs(raw: string | null): TabsState {
  try {
    const v = JSON.parse(raw ?? "null");
    if (!v || !Array.isArray(v.tabs)) return emptyTabs;
    const tabs: AppTab[] = v.tabs
      .filter((t: unknown): t is AppTab => !!t && typeof (t as AppTab).path === "string" && (t as AppTab).path.startsWith("/"))
      .slice(0, MAX_TABS)
      .map((t: AppTab) => ({ path: t.path, search: typeof t.search === "string" ? t.search : "", title: typeof t.title === "string" ? t.title : undefined, used: Number(t.used) || 0 }));
    const active = tabs.some((t) => t.path === v.active) ? v.active : tabs[0]?.path ?? null;
    return { tabs, active, clock: Math.max(0, ...tabs.map((t) => t.used)) };
  } catch {
    return emptyTabs;
  }
}
