import { backend } from "../../lib/backend";
import type { Template } from "../../lib/types";

// Templates de página: os da plataforma (public/page-templates, vão junto com o app)
// mais os cadastrados pelo admin em Administração > Modelos (Páginas).
export interface PageTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  url?: string; // template da plataforma: HTML carregado sob demanda
  html?: string | null; // template do admin: HTML já vem do banco
  builtin: boolean;
}

const cache = new Map<string, string>();

export async function listPageTemplates(): Promise<PageTemplate[]> {
  const [builtins, custom] = await Promise.all([
    fetch("/page-templates/manifest.json").then((r) => (r.ok ? r.json() : [])).catch(() => []) as Promise<Omit<PageTemplate, "builtin">[]>,
    backend.listTemplates("paginas").catch(() => [] as Template[]),
  ]);
  return [
    ...custom.filter((t) => t.html).map((t) => ({ id: t.id, name: t.name, category: t.category, description: t.description, html: t.html, builtin: false })),
    ...builtins.map((t) => ({ ...t, builtin: true })),
  ];
}

export async function templateHtml(t: PageTemplate) {
  if (t.html) return t.html;
  if (!t.url) return "";
  if (!cache.has(t.url)) cache.set(t.url, await fetch(t.url).then((r) => r.text()));
  return cache.get(t.url)!;
}

// Converte para o formato que a aba Modelos passa para a aba Criar (pick)
export async function toTemplate(t: PageTemplate): Promise<Template> {
  return {
    id: t.id, tool_id: "paginas", name: t.name, category: t.category, description: t.description, image_url: "", prompt: "",
    uses: 0, sort: 0, active: true, likes: 0, html: await templateHtml(t),
  };
}
