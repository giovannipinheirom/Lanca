// Detector de frase pronta (estudo de caso de 11/11/2026: texto genérico destrói a confiança). Marca no resultado
// as expressões que soam como "promessa pronta", com uma dica de troca. A mesma lista orienta os prompts no
// servidor (supabase/functions/_shared/style.ts); aqui é a segunda linha de defesa, visível para quem vai publicar.

export interface GenericHit {
  phrase: string; // como apareceu no texto
  tip: string;
}

const RULES: { re: RegExp; tip: string }[] = [
  { re: /transform(e|ar|a) (a )?sua vida/i, tip: "Diga o que muda no dia dele, com uma cena concreta." },
  { re: /(descubra|conhe[cç]a) o segredo|segredo que ningu[eé]m/i, tip: "Troque o mistério pelo mecanismo da oferta, dito com clareza." },
  { re: /revolucion[aá]ri[oa]/i, tip: "Mostre o que é diferente, sem adjetivo." },
  { re: /\bincr[ií]ve(l|is)\b/i, tip: "Adjetivo vazio: troque por um fato ou detalhe." },
  { re: /\bjornada\b/i, tip: "Palavra de palestra: fale da situação real do avatar." },
  { re: /desbloqu(eie|ear)/i, tip: "Jargão de IA: diga o que a pessoa passa a conseguir fazer." },
  { re: /potencializ(e|ar)/i, tip: "Jargão: diga quanto ou como melhora, se souber." },
  { re: /\beleve (o|a|seu|sua)\b/i, tip: "Jargão de tradução: use um verbo do dia a dia." },
  { re: /mud(e|ar) de vida/i, tip: "Promessa ampla demais: fique no resultado específico do produto." },
  { re: /resultados? garantid[oa]s?|garant(e|imos) resultado/i, tip: "Promessa de resultado é proibida no Meta e gera reembolso." },
  { re: /o melhor do mercado/i, tip: "Afirmação sem prova: diga por que é diferente." },
  { re: /n[aã]o perca (essa|esta) oportunidade/i, tip: "Urgência genérica: use um motivo real (prazo, bônus, vagas) ou tire." },
  { re: /chegou a hora/i, tip: "Abertura batida: comece pela dor ou pela cena do avatar." },
  { re: /sem (nenhum )?esfor[cç]o/i, tip: "Ninguém acredita: diga quanto esforço é (ex.: 10 minutos por dia)." },
  { re: /m[eé]todo infal[ií]vel/i, tip: "Promessa exagerada: tire o \"infalível\"." },
  { re: /\bmergulhe\b/i, tip: "Tradução literal do inglês: use \"veja\", \"entenda\" ou corte." },
  { re: /\bno mundo (atual|de hoje)\b|nos dias de hoje/i, tip: "Abertura de redação escolar: comece direto." },
];

/** Frases prontas encontradas no texto, uma vez cada, na ordem em que aparecem. */
export function findGeneric(text: string): GenericHit[] {
  const hits: { at: number; hit: GenericHit }[] = [];
  for (const r of RULES) {
    const m = r.re.exec(text);
    if (m) hits.push({ at: m.index, hit: { phrase: m[0], tip: r.tip } });
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.hit);
}
