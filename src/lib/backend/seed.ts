import type { Branding, CreditPack, Plan, Tool, ToolId } from "../types";
import { PLAN_COPY, PRICING } from "../pricing";

// Mesmos dados das migrações (0001_base; Slides liberado na 0007; preços e créditos da 0008;
// funil por ferramenta da 0009; 1 crédito por uso, R$ 29 e plano Teste da 0011;
// vídeo a 8 créditos da 0013)

const ALL_TOOLS: ToolId[] = ["criativos", "carrosseis", "videos", "thumbnails", "paginas", "copies", "influencer", "fotos", "slides", "editor"];

const tool = (id: ToolId, name: string, description: string, credit_cost: number, free_trials: number, sort: number, pitch: string): Tool => ({
  id, name, description, credit_cost, free_trials, sort, pitch, extra_credit_cost: 1,
  price_cents: 2900, included_credits: 20, recurring: true,
  enabled: true, coming_soon: false, checkout_url: null,
});

export const seedTools: Tool[] = [
  tool("criativos", "Criativos", "Imagens que vendem em segundos", 1, 1, 1, "Crie anúncios que param o scroll em segundos, a partir de modelos que já vendem."),
  tool("carrosseis", "Carrosséis", "Slides que educam e convertem", 1, 1, 2, "Carrosséis prontos para o Instagram: roteiro, design e legenda feitos pela IA."),
  tool("videos", "Vídeos com IA", "Vídeos prontos para qualquer plataforma", 8, 1, 3, "Vídeos com IA estrelados pelo seu influencer, prontos para Reels, TikTok e anúncios."),
  tool("thumbnails", "Thumbnails", "Capas que atraem e geram cliques", 1, 1, 4, "Capas no padrão das thumbnails que mais viralizam no seu nicho."),
  tool("paginas", "Páginas", "Páginas completas em poucos cliques", 1, 1, 5, "Página de vendas completa em minutos, editável e publicada com um link."),
  tool("copies", "Robô de Copy", "Copies persuasivas que vendem 24/7", 1, 1, 6, "Copies de vendas, anúncios e e-mails no estilo dos maiores copywriters."),
  tool("influencer", "Influencer IA", "Avatares que geram conteúdo realista", 1, 1, 7, "Um influencer virtual consistente, que posa com o seu produto em qualquer cenário."),
  tool("fotos", "Fotos Pro", "Fotos profissionais mantendo sua identidade", 1, 1, 8, "Fotos profissionais suas em dezenas de estilos, sem estúdio e sem fotógrafo."),
  tool("slides", "Slides", "Apresentações que impressionam", 1, 1, 9, "Apresentações bonitas a partir de um tema, com exportação em PDF."),
  // Migração 0022: roda no navegador, sem IA, não custa crédito
  { ...tool("editor", "Editor de Vídeo", "Corte, textos e música nos seus criativos", 0, 0, 10, "Edite seus criativos em vídeo no navegador: corte, junte, coloque textos e música e exporte pronto para anunciar."), extra_credit_cost: 0, price_cents: null, included_credits: 0 },
];

export const seedPlans: Plan[] = [
  { id: "free", name: "Teste", description: "Modo teste: experimente cada ferramenta com as gerações grátis dela", price_cents: 0, byok: false, initial_credits: 0, monthly_credits: 0, tools: [], checkout_url: null, highlight: false, active: true, sort: 0, radar: false },
  { id: "basico", name: "Básico", description: "30 créditos por mês, as ferramentas e o radar de ofertas inteiro, atualizado 2x por semana", price_cents: 3700, byok: false, initial_credits: 30, monthly_credits: 30, tools: ALL_TOOLS, checkout_url: null, highlight: false, active: false, sort: 1, radar: true },
  { id: "premium", name: "Premium", description: "100 créditos por mês, as ferramentas e o radar de ofertas inteiro, atualizado 2x por semana", price_cents: 11900, byok: false, initial_credits: 100, monthly_credits: 100, tools: ALL_TOOLS, checkout_url: null, highlight: false, active: false, sort: 2, radar: true },
  // Entrada do briefing de 12/11/2026 (0026): Lança Radar R$ 47 com 1 uso grátis de cada ferramenta; Pro R$ 197
  { id: "radar", name: PRICING.radar.name, description: PLAN_COPY.radar, price_cents: PRICING.radar.monthly_cents, annual_price_cents: PRICING.radar.annual_cents, byok: false, initial_credits: 0, monthly_credits: 0, tools: ["editor"], checkout_url: null, highlight: true, active: true, sort: 1, radar: true, credits_unlock: true },
  { id: "pro", name: PRICING.pro.name, description: PLAN_COPY.pro, price_cents: PRICING.pro.monthly_cents, byok: false, initial_credits: PRICING.pro.monthly_credits, monthly_credits: PRICING.pro.monthly_credits, tools: ALL_TOOLS, checkout_url: null, highlight: false, active: true, sort: 2, radar: true },
];

// Recargas: mais caras por crédito que os planos, para o plano continuar sendo a melhor compra
const pack = (n: number, name: string, credits: number, price_cents: number, highlight = false): CreditPack => ({
  id: `demo-pack-${n}`, name, credits, price_cents, highlight, checkout_url: null, active: true, sort: n,
});
export const seedCreditPacks: CreditPack[] = [
  pack(0, PRICING.credits_20.name, PRICING.credits_20.credits, PRICING.credits_20.price_cents),
  pack(1, "Recarga P", 20, 2900),
  pack(2, "Recarga M", 60, 7900, true),
  pack(3, "Recarga G", 200, 24700),
];


export const seedBranding: Branding = {
  app_name: "Lança",
  tagline: "Ofertas low ticket do radar à decisão de escalar",
  logo_url: null,
  primary_color: "#0071e3",
  accent_color: "#0071e3",
  font_display: "Inter",
  support_url: null,
};

// Marca de fábrica antiga (laranja #FF4D1A + Cabinet Grotesk) trocada pela atual. Mesma regra da migração 0023:
// só troca o que ainda está exatamente no padrão antigo, nunca a marca escolhida pelo admin. Vale na leitura para
// o site já sair com a identidade nova mesmo num banco em que a 0023 ainda não rodou.
export function upgradeFactoryBranding(b: Branding): Branding {
  const old = (c: string | null | undefined) => c?.trim().toLowerCase() === "#ff4d1a";
  return {
    ...b,
    primary_color: old(b.primary_color) ? seedBranding.primary_color : b.primary_color,
    accent_color: old(b.accent_color) ? seedBranding.accent_color : b.accent_color,
    font_display: b.font_display === "Cabinet Grotesk" ? seedBranding.font_display : b.font_display,
  };
}
