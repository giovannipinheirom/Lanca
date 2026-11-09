import type { ComponentType } from "react";
import { TOOL_ICONS } from "../components/ToolIcon";
import type { ToolId } from "./types";

// Aparência e rota de cada ferramenta. Nome, preço e regras vêm do banco (tabela tools).
export interface ToolMeta {
  id: ToolId;
  menuLabel: string;
  path: string;
  icon: ComponentType<{ className?: string; style?: React.CSSProperties }>; // ícone próprio (components/ToolIcon.tsx)
  color: string; // fundo neutro do ícone nas telas antigas (o padrão novo não usa uma cor por ferramenta)
  modelKind: "image" | "text" | "video";
  phase: number; // fase do plano de construção em que a ferramenta fica pronta
  onDashboard: boolean;
  badge?: string;
}

// Um destaque só (seção 12.2): nada de uma cor por ferramenta
const NEUTRAL = "#2a2a26";

export const TOOL_META: Record<ToolId, ToolMeta> = {
  criativos: { id: "criativos", menuLabel: "Criativos", path: "/criativos", icon: TOOL_ICONS.criativos, color: NEUTRAL, modelKind: "image", phase: 2, onDashboard: true, badge: "MAIS USADO" },
  carrosseis: { id: "carrosseis", menuLabel: "Carrosséis", path: "/carrosseis", icon: TOOL_ICONS.carrosseis, color: NEUTRAL, modelKind: "text", phase: 6, onDashboard: true },
  videos: { id: "videos", menuLabel: "Vídeos", path: "/videos", icon: TOOL_ICONS.videos, color: NEUTRAL, modelKind: "video", phase: 7, onDashboard: true },
  thumbnails: { id: "thumbnails", menuLabel: "Thumbnails", path: "/thumbnails", icon: TOOL_ICONS.thumbnails, color: NEUTRAL, modelKind: "image", phase: 3, onDashboard: true },
  paginas: { id: "paginas", menuLabel: "Páginas", path: "/paginas", icon: TOOL_ICONS.paginas, color: NEUTRAL, modelKind: "text", phase: 5, onDashboard: true },
  copies: { id: "copies", menuLabel: "Copies", path: "/copies", icon: TOOL_ICONS.copies, color: NEUTRAL, modelKind: "text", phase: 4, onDashboard: true },
  influencer: { id: "influencer", menuLabel: "Influencer IA", path: "/influencer", icon: TOOL_ICONS.influencer, color: NEUTRAL, modelKind: "image", phase: 7, onDashboard: true },
  fotos: { id: "fotos", menuLabel: "Fotos Pro", path: "/fotos", icon: TOOL_ICONS.fotos, color: NEUTRAL, modelKind: "image", phase: 3, onDashboard: false },
  slides: { id: "slides", menuLabel: "Slides", path: "/slides", icon: TOOL_ICONS.slides, color: NEUTRAL, modelKind: "text", phase: 8, onDashboard: true },
  // Editor de Vídeo (09/11/2026): roda no navegador, sem IA e sem créditos
  editor: { id: "editor", menuLabel: "Editor de Vídeo", path: "/editor", icon: TOOL_ICONS.editor, color: NEUTRAL, modelKind: "video", phase: 9, onDashboard: true, badge: "NOVO" },
};

// Ordem do menu "Estúdio IA" (igual ao original)
export const MENU_ORDER: ToolId[] = ["criativos", "carrosseis", "videos", "editor", "thumbnails", "paginas", "copies", "influencer", "fotos", "slides"];
// Ordem da grade "O que você quer criar hoje?"
export const DASHBOARD_ORDER: ToolId[] = ["criativos", "carrosseis", "videos", "editor", "thumbnails", "influencer", "copies", "paginas", "slides"];

// Provedor que atende o modelo (mesma regra do servidor: gpt-* é OpenAI, o resto é Google)
export const modelProvider = (id: string): "openai" | "google" => (id.startsWith("gpt") ? "openai" : "google");

export interface AiModel {
  id: string;
  label: string;
  group: string;
  tag?: string;
}

// Seletor de modelo da barra superior. A lista muda conforme a ferramenta aberta.
export const MODELS: Record<ToolMeta["modelKind"], AiModel[]> = {
  image: [
    { id: "nano-banana-2", label: "Nano Banana 2 (Flash)", group: "Google Gemini", tag: "Recomendado" },
    { id: "nano-banana-pro", label: "Nano Banana Pro", group: "Google Gemini", tag: "Máxima qualidade" },
    { id: "nano-banana-1", label: "Nano Banana 1 (legado)", group: "Google Gemini", tag: "Legado" },
    { id: "gpt-image-2", label: "GPT Image 2", group: "OpenAI", tag: "Flagship" },
    { id: "gpt-image-1", label: "GPT Image 1", group: "OpenAI", tag: "Legado" },
  ],
  text: [
    { id: "gemini-flash", label: "Gemini 3.8 Flash", group: "Google Gemini", tag: "Recomendado" },
    { id: "gemini-pro", label: "Gemini 3.1 Pro", group: "Google Gemini", tag: "Máxima qualidade" },
    { id: "gpt-5", label: "GPT-5", group: "OpenAI", tag: "Flagship" },
  ],
  video: [
    // Veo 3.1 Preview saiu da API do Gemini em 22/10/2026; o Omni Flash gera vídeo com áudio nativo
    { id: "omni-flash", label: "Gemini Omni Flash", group: "Google", tag: "Recomendado" },
  ],
};
