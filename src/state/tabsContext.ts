import { createContext, useContext, useEffect } from "react";
import { useLocation } from "react-router-dom";
import type { TabsState } from "../lib/tabs";

// Abas do app (como num navegador). O estado fica no navegador de cada pessoa: é conveniência, não dado.
export interface TabsCtx {
  state: TabsState;
  close: (path: string) => void;
  closeOthers: (path: string) => void;
  setTitle: (path: string, title: string | undefined) => void;
}

export const TabsContext = createContext<TabsCtx | null>(null);

export function useTabs() {
  return useContext(TabsContext);
}

// A tela dá nome à própria aba (ex.: o nome da oferta). Fora do layout com abas, não faz nada.
export function useTabTitle(title: string | undefined) {
  const tabs = useContext(TabsContext);
  const { pathname } = useLocation();
  const setTitle = tabs?.setTitle;
  useEffect(() => { if (title) setTitle?.(pathname, title); }, [setTitle, pathname, title]);
}
