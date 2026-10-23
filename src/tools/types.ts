import type { Template } from "../lib/types";

export type ToolTab = "criar" | "modelos" | "biblioteca";

// Modelo escolhido na aba Modelos para usar na aba Criar
export interface TemplatePick {
  template: Template;
  mode: "remix" | "base";
}

export interface ToolViewProps {
  goTo: (tab: ToolTab) => void;
  pick: TemplatePick | null;
  setPick: (p: TemplatePick | null) => void;
}
