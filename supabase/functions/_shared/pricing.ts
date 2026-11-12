// Fonte única dos preços e limites da Entrada "Lança Radar" (briefing de 12/11/2026, §1).
// Sem dependências: o app (src/lib/pricing.ts) e as Edge Functions importam este mesmo arquivo.
// Os planos também ficam na tabela plans (editáveis no admin); estes valores são o padrão de fábrica deles e o
// que não está no banco (trial, 1º mês do Pro, bump, downsell e limites do uso grátis).

export const PLAN_RADAR = "radar";
export const PLAN_PRO = "pro";

export const PRICING = {
  radar: { name: "Lança Radar", monthly_cents: 4700, annual_cents: 39700, trial_days: 3 },
  pro: { name: "Lança Pro", monthly_cents: 19700, first_month_cents: 9700, monthly_credits: 300 },
  credits_20: { name: "Pacote 20 créditos", credits: 20, price_cents: 2700 },
  order_bump_kit: { name: "Kit de 3 ofertas da semana", price_cents: 2700 },
  guarantee_days: 7,
  free_use: {
    // Vídeo grátis: só 9:16 e curto (custa 8 créditos para o dono)
    video_max_seconds: 15,
    video_aspect: "9:16",
  },
} as const;

/** Desconto do cupom do 1º mês do Pro (upsell): R$ 197 − R$ 97 = R$ 100, uma vez só. */
export const PRO_FIRST_MONTH_DISCOUNT_CENTS = PRICING.pro.monthly_cents - PRICING.pro.first_month_cents;

// Textos fixos do briefing (§9)
export const PLAN_COPY = {
  radar: "Radar de ofertas atualizado toda segunda e quinta, Método dos Portões e decisão com seus números. Inclui 1 uso de cada ferramenta de IA.",
  pro: "Tudo do Radar, com as 10 ferramentas sem cadeado e 300 créditos por mês. 1 crédito = 1 criativo, 1 copy ou 1 página. Vídeo usa 8.",
  badge_free: "1 grátis",
  badge_locked: "Usado. Ilimitado no Pro.",
} as const;
