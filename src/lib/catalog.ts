import {
  Bot, Camera, Film, Globe, Palette, PenLine, Play, Presentation, RectangleVertical, type LucideIcon,
} from "lucide-react";
import type { ToolId } from "./types";

// Aparência e rota de cada ferramenta. Nome, preço e regras vêm do banco (tabela tools).
export interface ToolMeta {
  id: ToolId;
  menuLabel: string;
  path: string;
  icon: LucideIcon;
  color: string; // cor do ícone nos cards
  modelKind: "image" | "text" | "video";
  phase: number; // fase do plano de construção em que a ferramenta fica pronta
  onDashboard: boolean;
  badge?: string;
}

export const TOOL_META: Record<ToolId, ToolMeta> = {
  criativos: { id: "criativos", menuLabel: "Criativos", path: "/criativos", icon: Palette, color: "#6d5efc", modelKind: "image", phase: 2, onDashboard: true, badge: "MAIS USADO" },
  carrosseis: { id: "carrosseis", menuLabel: "Carrosséis", path: "/carrosseis", icon: RectangleVertical, color: "#10b981", modelKind: "text", phase: 6, onDashboard: true },
  videos: { id: "videos", menuLabel: "Vídeos", path: "/videos", icon: Film, color: "#ef4444", modelKind: "video", phase: 7, onDashboard: true },
  thumbnails: { id: "thumbnails", menuLabel: "Thumbnails", path: "/thumbnails", icon: Play, color: "#f97316", modelKind: "image", phase: 3, onDashboard: true },
  paginas: { id: "paginas", menuLabel: "Páginas", path: "/paginas", icon: Globe, color: "#8b5cf6", modelKind: "text", phase: 5, onDashboard: true },
  copies: { id: "copies", menuLabel: "Copies", path: "/copies", icon: PenLine, color: "#0ea5e9", modelKind: "text", phase: 4, onDashboard: true },
  influencer: { id: "influencer", menuLabel: "Influencer IA", path: "/influencer", icon: Bot, color: "#ec4899", modelKind: "image", phase: 7, onDashboard: true },
  fotos: { id: "fotos", menuLabel: "Fotos Pro", path: "/fotos", icon: Camera, color: "#14b8a6", modelKind: "image", phase: 3, onDashboard: false },
  slides: { id: "slides", menuLabel: "Slides", path: "/slides", icon: Presentation, color: "#6366f1", modelKind: "text", phase: 8, onDashboard: true },
};

// Ordem do menu "Estúdio IA" (igual ao original)
export const MENU_ORDER: ToolId[] = ["criativos", "carrosseis", "videos", "thumbnails", "paginas", "copies", "influencer", "fotos", "slides"];
// Ordem da grade "O que você quer criar hoje?"
export const DASHBOARD_ORDER: ToolId[] = ["criativos", "carrosseis", "videos", "thumbnails", "influencer", "copies", "paginas", "slides"];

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
