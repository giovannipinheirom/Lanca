// Primeira semana com valor (estudo de caso de 11/11/2026: o valor precisa aparecer na primeira semana, com pouca
// curva de uso). Caminho guiado do radar ao anúncio no ar e aos primeiros números, calculado só com o que já
// existe na conta (ofertas, fases e gerações). Lógica pura, testada em firstWeek.test.ts.
import { dnaCompleteness, PHASES } from "./offerMethod";
import type { Generation, Offer } from "./types";

export interface FirstWeekStep {
  id: "oferta" | "dna" | "criativo" | "copy" | "pagina" | "portao" | "no_ar";
  title: string;
  short: string; // rótulo curto para a linha dos passos na tela larga
  text: string;
  done: boolean;
  href: string;
  cta: string;
}

const phaseIndex = (f: string) => PHASES.findIndex((p) => p.id === f);

/** A oferta que o caminho acompanha: a mais adiantada no trilho (empate: a mais recente). */
export function focusOffer(offers: Offer[]): Offer | null {
  const live = offers.filter((o) => !o.archived_at);
  if (!live.length) return null;
  return [...live].sort((a, b) => phaseIndex(b.fase) - phaseIndex(a.fase) || b.created_at.localeCompare(a.created_at))[0];
}

// Onboarding guiado por 1 oferta (briefing de 12/11/2026, §6): Radar → Começar esta oferta → DNA → 1º criativo →
// copy → página → Portões, até o anúncio no ar. Cada ferramenta abre ligada à oferta (?oferta=), então o uso
// grátis já sai com o DNA (nicho, avatar, dor, mecanismo e Sua voz).
export function firstWeekSteps(offers: Offer[], gens: Generation[], radarAccess: boolean): FirstWeekStep[] {
  const o = focusOffer(offers);
  const at = o ? phaseIndex(o.fase) : -1;
  const base = o ? `/ofertas/${o.id}` : "/ofertas";
  const made = (tool: string) => !!o && gens.some((g) => g.offer_id === o.id && g.tool_id === tool);
  const tool = (path: string) => (o ? `${path}?oferta=${o.id}` : "/ofertas");
  return [
    {
      id: "oferta", short: "Oferta",
      title: radarAccess ? "Escolha uma oferta no radar" : "Crie sua primeira oferta",
      text: radarAccess ? "Abra o radar, veja por que cada uma está subindo e clique em Começar esta oferta." : "Do zero ou a partir de uma referência que você já acompanha.",
      done: !!o,
      href: radarAccess ? "/radar" : "/ofertas",
      cta: radarAccess ? "Abrir o radar" : "Criar oferta",
    },
    {
      id: "dna", short: "DNA",
      title: "Complete o DNA",
      text: "Avatar, dor e mecanismo (a Análise preenche boa parte) e cole textos seus em Sua voz: é o que tira a cara de IA das peças.",
      done: !!o && dnaCompleteness(o.dna ?? {}) >= 0.5,
      href: `${base}?aba=dna`,
      cta: "Abrir o DNA",
    },
    { id: "criativo", short: "Criativo", title: "Gere o 1º criativo", text: "Seu uso grátis de Criativos, já com o DNA da oferta.", done: made("criativos"), href: tool("/criativos"), cta: "Criar o criativo" },
    { id: "copy", short: "Copy", title: "Escreva a copy", text: "Seu uso grátis do Robô de Copy: texto principal, variações e títulos para o anúncio.", done: made("copies"), href: tool("/copies"), cta: "Escrever a copy" },
    { id: "pagina", short: "Página", title: "Monte a página", text: "Seu uso grátis de Páginas: a página de vendas da oferta, pronta para editar.", done: made("paginas"), href: tool("/paginas"), cta: "Criar a página" },
    {
      id: "portao", short: "G1",
      title: "Passe pelo 1º portão",
      text: "Confira a evidência da referência (G1) e leve a oferta para a modelagem.",
      done: at > phaseIndex("analise"),
      href: base,
      cta: "Abrir a oferta",
    },
    {
      id: "no_ar", short: "No ar",
      title: "Coloque no ar",
      text: "Confira checkout e pixel, baixe o kit e suba no Gerenciador do Meta.",
      done: at >= phaseIndex("em_teste"),
      href: `${base}?aba=pre_lancamento`,
      cta: "Conferir antes de subir",
    },
  ];
}

/** Quantos passos faltam até o anúncio estar no ar (para a frase do topo). */
export function stepsToLive(steps: FirstWeekStep[]): number {
  const live = steps.findIndex((s) => s.id === "no_ar");
  return steps.slice(0, live + 1).filter((s) => !s.done).length;
}
