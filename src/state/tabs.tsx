import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { closeOthers, closeTab, parseTabs, setTabTitle, visitTab, type TabsState } from "../lib/tabs";
import { TabsContext, type TabsCtx } from "./tabsContext";

// Abas do app (como num navegador). O estado fica no navegador de cada pessoa: é conveniência, não dado.

function read(key: string) {
  try { return parseTabs(localStorage.getItem(key)); } catch { return parseTabs(null); }
}

export function TabsProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const key = `hubia-tabs:${userId}`;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState<TabsState>(() => read(key));

  // Toda tela visitada abre (ou foca) a sua aba
  useEffect(() => setState((s) => visitTab(s, pathname, search)), [pathname, search]);
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch { /* sem armazenamento: vale só nesta visita */ }
  }, [key, state]);

  const close = useCallback((path: string) => {
    const r = closeTab(state, path);
    setState(r.state);
    if (r.next) navigate(r.next);
  }, [state, navigate]);

  const value = useMemo<TabsCtx>(() => ({
    state,
    close,
    closeOthers: (path) => {
      const t = state.tabs.find((x) => x.path === path);
      setState((s) => closeOthers(s, path));
      if (t && state.active !== path) navigate(t.path + t.search);
    },
    setTitle: (path, title) => setState((s) => setTabTitle(s, path, title)),
  }), [state, close, navigate]);

  return <TabsContext.Provider value={value}>{children}</TabsContext.Provider>;
}
