import type { Branding, Plan, Tool, ToolId } from "../types";

// Mesmos dados iniciais da migração supabase/migrations/0001_base.sql (Slides liberado na 0007)

const ALL_TOOLS: ToolId[] = ["criativos", "carrosseis", "videos", "thumbnails", "paginas", "copies", "influencer", "fotos", "slides"];

const tool = (id: ToolId, name: string, description: string, credit_cost: number, free_trials: number, price_cents: number, sort: number): Tool => ({
  id, name, description, credit_cost, free_trials, price_cents, sort,
  enabled: true, coming_soon: false, checkout_url: null,
});

export const seedTools: Tool[] = [
  tool("criativos", "Criativos", "Imagens que vendem em segundos", 2, 2, 9700, 1),
  tool("carrosseis", "Carrosséis", "Slides que educam e convertem", 3, 1, 9700, 2),
  tool("videos", "Vídeos com IA", "Vídeos prontos para qualquer plataforma", 20, 1, 9700, 3),
  tool("thumbnails", "Thumbnails", "Capas que atraem e geram cliques", 2, 2, 4700, 4),
  tool("paginas", "Páginas", "Páginas completas em poucos cliques", 5, 1, 9700, 5),
  tool("copies", "Robô de Copy", "Copies persuasivas que vendem 24/7", 1, 2, 9700, 6),
  tool("influencer", "Influencer IA", "Avatares que geram conteúdo realista", 5, 1, 9700, 7),
  tool("fotos", "Fotos Pro", "Fotos profissionais mantendo sua identidade", 2, 2, 9700, 8),
  tool("slides", "Slides", "Apresentações que impressionam", 3, 1, 9700, 9),
];

export const seedPlans: Plan[] = [
  { id: "free", name: "Free", description: "Plano gratuito: teste as ferramentas com gerações grátis", price_cents: 0, byok: false, initial_credits: 0, monthly_credits: 0, tools: [], checkout_url: null, highlight: false, active: true, sort: 0 },
  { id: "basico", name: "Básico", description: "Uso ilimitado conectando sua própria chave de API", price_cents: 4700, byok: true, initial_credits: 0, monthly_credits: 0, tools: ALL_TOOLS, checkout_url: null, highlight: false, active: true, sort: 1 },
  { id: "premium", name: "Premium", description: "Sem precisar de API: créditos inclusos todo mês", price_cents: 14700, byok: false, initial_credits: 1000, monthly_credits: 1000, tools: ALL_TOOLS, checkout_url: null, highlight: true, active: true, sort: 2 },
];

export const seedBranding: Branding = {
  app_name: "Hub IA",
  tagline: "Seu hub de geração com IA",
  logo_url: null,
  primary_color: "#3b5bfd",
  accent_color: "#7c3aed",
  font_display: "Sora",
  support_url: null,
};
