import type { Branding, CreditPack, Plan, Tool, ToolId } from "../types";

// Mesmos dados das migrações (0001_base; Slides liberado na 0007; preços e créditos da 0008;
// funil por ferramenta da 0009)

const ALL_TOOLS: ToolId[] = ["criativos", "carrosseis", "videos", "thumbnails", "paginas", "copies", "influencer", "fotos", "slides"];

const tool = (id: ToolId, name: string, description: string, credit_cost: number, free_trials: number, sort: number, pitch: string): Tool => ({
  id, name, description, credit_cost, free_trials, sort, pitch,
  price_cents: id === "videos" ? 4700 : 2700, included_credits: id === "videos" ? 200 : 100, recurring: true,
  enabled: true, coming_soon: false, checkout_url: null,
});

export const seedTools: Tool[] = [
  tool("criativos", "Criativos", "Imagens que vendem em segundos", 5, 1, 1, "Crie anúncios que param o scroll em segundos, a partir de modelos que já vendem."),
  tool("carrosseis", "Carrosséis", "Slides que educam e convertem", 2, 1, 2, "Carrosséis prontos para o Instagram: roteiro, design e legenda feitos pela IA."),
  tool("videos", "Vídeos com IA", "Vídeos prontos para qualquer plataforma", 60, 0, 3, "Vídeos com IA estrelados pelo seu influencer, prontos para Reels, TikTok e anúncios."),
  tool("thumbnails", "Thumbnails", "Capas que atraem e geram cliques", 5, 1, 4, "Capas no padrão das thumbnails que mais viralizam no seu nicho."),
  tool("paginas", "Páginas", "Páginas completas em poucos cliques", 8, 1, 5, "Página de vendas completa em minutos, editável e publicada com um link."),
  tool("copies", "Robô de Copy", "Copies persuasivas que vendem 24/7", 2, 1, 6, "Copies de vendas, anúncios e e-mails no estilo dos maiores copywriters."),
  tool("influencer", "Influencer IA", "Avatares que geram conteúdo realista", 5, 1, 7, "Um influencer virtual consistente, que posa com o seu produto em qualquer cenário."),
  tool("fotos", "Fotos Pro", "Fotos profissionais mantendo sua identidade", 5, 1, 8, "Fotos profissionais suas em dezenas de estilos, sem estúdio e sem fotógrafo."),
  tool("slides", "Slides", "Apresentações que impressionam", 3, 1, 9, "Apresentações bonitas a partir de um tema, com exportação em PDF."),
];

export const seedPlans: Plan[] = [
  { id: "free", name: "Free", description: "Plano gratuito: teste as ferramentas com gerações grátis", price_cents: 0, byok: false, initial_credits: 0, monthly_credits: 0, tools: [], checkout_url: null, highlight: false, active: true, sort: 0 },
  { id: "basico", name: "Básico", description: "150 créditos por mês para usar em todas as ferramentas, sem precisar de chave de API", price_cents: 3700, byok: false, initial_credits: 150, monthly_credits: 150, tools: ALL_TOOLS, checkout_url: null, highlight: false, active: true, sort: 1 },
  { id: "premium", name: "Premium", description: "500 créditos por mês em todas as ferramentas, sem precisar de chave de API", price_cents: 11900, byok: false, initial_credits: 500, monthly_credits: 500, tools: ALL_TOOLS, checkout_url: null, highlight: true, active: true, sort: 2 },
];

// Recargas: mais caras por crédito que os planos, para o plano continuar sendo a melhor compra
const pack = (n: number, name: string, credits: number, price_cents: number, highlight = false): CreditPack => ({
  id: `demo-pack-${n}`, name, credits, price_cents, highlight, checkout_url: null, active: true, sort: n,
});
export const seedCreditPacks: CreditPack[] = [
  pack(1, "Recarga P", 100, 2900),
  pack(2, "Recarga M", 300, 7900, true),
  pack(3, "Recarga G", 1000, 24700),
];

// Edição/seção de página com IA (paginas.ts: PAGE_EDIT_COST) e Legenda IA avulsa (carrosseis.ts: CAPTION_COST)
export const PAGE_EDIT_COST = 3;
export const CAPTION_COST = 1;

export const seedBranding: Branding = {
  app_name: "Hub IA",
  tagline: "Seu hub de geração com IA",
  logo_url: null,
  primary_color: "#3b5bfd",
  accent_color: "#7c3aed",
  font_display: "Sora",
  support_url: null,
};
