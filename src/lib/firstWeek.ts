// Primeira semana com valor (estudo de caso de 11/11/2026: o valor precisa aparecer na primeira semana, com pouca
// curva de uso). Caminho guiado do radar ao anúncio no ar e aos primeiros números, calculado só com o que já
// existe na conta (ofertas, fases e gerações). Lógica pura, testada em firstWeek.test.ts.
import { dnaCompleteness, PHASES } from "./offerMethod";
import type { Generation, Offer } from "./types";

export interface FirstWeekStep {
  id: "oferta" | "dna" | "anuncio" | "no_ar" | "numeros";
  title: string;
  text: string;
  done: boolean;
  href: string;
  cta: string;
}

const phaseIndex = (f: string) => PHASES.findIndex((p) => p.id === f);
const AD_TOOLS = new Set(["criativos", "copies", "videos", "carrosseis"]);

/** A oferta que o caminho acompanha: a mais adiantada no trilho (empate: a mais recente). */
export function focusOffer(offers: Offer[]): Offer | null {
  const live = offers.filter((o) => !o.archived_at);
  if (!live.length) return null;
  return [...live].sort((a, b) => phaseIndex(b.fase) - phaseIndex(a.fase) || b.created_at.localeCompare(a.created_at))[0];
}

export function firstWeekSteps(offers: Offer[], gens: Generation[], radarAccess: boolean): FirstWeekStep[] {
  const o = focusOffer(offers);
  const at = o ? phaseIndex(o.fase) : -1;
  const base = o ? `/ofertas/${o.id}` : "/ofertas";
  const hasAd = !!o && gens.some((g) => g.offer_id === o.id && AD_TOOLS.has(g.tool_id));
  return [
    {
      id: "oferta",
      title: radarAccess ? "Escolha uma oferta no radar" : "Crie sua primeira oferta",
      text: radarAccess ? "Abra o radar, leia o porquê de cada uma e clique em Começar esta oferta." : "Do zero ou a partir de uma referência que você já acompanha.",
      done: !!o,
      href: radarAccess ? "/radar" : "/ofertas",
      cta: radarAccess ? "Abrir o radar" : "Criar oferta",
    },
    {
      id: "dna",
      title: "Complete o DNA",
      text: "Promessa, avatar, dor e mecanismo, e cole textos seus em Sua voz: é o que tira a cara de IA das peças.",
      done: !!o && dnaCompleteness(o.dna ?? {}) >= 0.5,
      href: `${base}?aba=dna`,
      cta: "Abrir o DNA",
    },
    {
      id: "anuncio",
      title: "Gere o primeiro anúncio",
      text: "Copy e criativo de dentro da oferta, cada um com a hipótese que vai testar.",
      done: hasAd,
      href: `${base}?aba=criacao`,
      cta: "Criar o anúncio",
    },
    {
      id: "no_ar",
      title: "Coloque no ar",
      text: "Confira checkout e pixel, baixe o kit e suba no Gerenciador do Meta.",
      done: at >= phaseIndex("em_teste"),
      href: `${base}?aba=pre_lancamento`,
      cta: "Conferir antes de subir",
    },
    {
      id: "numeros",
      title: "Traga os primeiros números",
      text: "Suba o CSV do Gerenciador: CPA e ROAS saem do código e o consultor diz se continua, mata ou escala.",
      done: at >= phaseIndex("decisao"),
      href: `${base}?aba=resultados`,
      cta: "Subir os números",
    },
  ];
}

/** Quantos passos faltam até o anúncio estar no ar (para a frase do topo). */
export function stepsToLive(steps: FirstWeekStep[]): number {
  const live = steps.findIndex((s) => s.id === "no_ar");
  return steps.slice(0, live + 1).filter((s) => !s.done).length;
}
