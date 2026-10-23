// Montagem do prompt dos Criativos. Fica no servidor para o "como" da
// geração não ficar exposto no navegador.

export type CreativeMode = "scratch" | "clone" | "remix" | "base" | "edit";

export const ELEMENTS: Record<string, string> = {
  seta: "uma seta desenhada à mão apontando para o título",
  selo: "um selo circular de destaque (badge) próximo ao título",
  estrelas: "uma fileira de 5 estrelas de avaliação, sem números nem depoimentos inventados",
  icones: "ícones 3D flutuantes relacionados ao tema do anúncio",
  tipografia3d: "título em tipografia 3D com volume, sombra e leve brilho",
  neon: "luzes neon e brilho colorido no cenário",
  bokeh: "fundo cinematográfico desfocado (bokeh)",
  cta: "um botão de chamada para ação com o texto \"Saiba mais\"",
};

const ASPECT_LABEL: Record<string, string> = {
  "1:1": "quadrado 1:1 (feed)",
  "4:5": "vertical 4:5 (feed do Instagram/Facebook)",
  "9:16": "vertical 9:16 (Stories e Reels)",
  "16:9": "horizontal 16:9",
};

// Pequenas variações de composição para um lote não sair com imagens iguais
const VARIATIONS = [
  "pessoa à direita, texto à esquerda",
  "pessoa centralizada, texto no topo",
  "pessoa em close à esquerda, texto à direita",
  "plano médio com o texto na parte de baixo",
  "ângulo levemente de baixo para cima, texto no topo",
  "composição diagonal dinâmica",
];

export function buildCreativePrompt(p: {
  mode: CreativeMode;
  aspect: string;
  headline: string;
  subheadline: string;
  hasPeople: boolean;
  hasProduct: boolean;
  hasLogo: boolean;
  elements: string[];
  variation: number;
  instructions?: string;
  templatePrompt?: string;
}): string {
  const lines: string[] = [];

  if (p.mode === "edit") {
    lines.push(
      "Edite a primeira imagem enviada (um anúncio pronto) aplicando somente a alteração pedida abaixo.",
      "Mantenha todo o resto: rosto e identidade da pessoa, textos, cores, layout e qualidade.",
      `Alteração pedida: ${p.instructions?.trim() || "melhore a qualidade geral"}.`,
      "Todo texto da imagem deve continuar em português do Brasil, com a grafia correta.",
    );
    return lines.join("\n");
  }

  lines.push(
    `Crie um criativo de anúncio pago de alta conversão para Meta Ads, formato ${ASPECT_LABEL[p.aspect] ?? p.aspect}.`,
    "Qualidade de agência: fotografia realista, iluminação de estúdio, nitidez alta, cores vivas e contraste forte.",
  );

  let ref = 0;
  if (p.mode === "clone" || p.mode === "remix") {
    lines.push(
      `A imagem ${++ref} é a REFERÊNCIA. Reproduza fielmente o layout, a hierarquia, a paleta de cores, o estilo da tipografia, o tipo de cenário e a atmosfera dela.`,
      "Troque apenas a pessoa, os textos e os elementos de marca pelos fornecidos abaixo. Não copie logotipos nem textos da referência.",
    );
  } else if (p.mode === "base") {
    lines.push(
      `A imagem ${++ref} é uma INSPIRAÇÃO. Use o conceito e o estilo como ponto de partida, com liberdade para criar uma composição nova e original.`,
      "Não copie logotipos nem textos da inspiração.",
    );
  } else {
    lines.push(`Composição sugerida: ${VARIATIONS[p.variation % VARIATIONS.length]}.`);
  }
  if (p.templatePrompt) lines.push(`Orientação do modelo: ${p.templatePrompt}`);

  if (p.hasPeople) {
    lines.push(
      `As próximas imagens mostram a PESSOA do anúncio. Use o rosto dela com fidelidade total (mesmos traços, tom de pele, cabelo e idade). Integre a pessoa ao cenário com luz e sombra coerentes, sem aparência de recorte.`,
    );
  } else {
    lines.push("Crie um personagem fictício, realista e carismático, adequado ao público do anúncio.");
  }
  if (p.hasProduct) lines.push("Inclua o PRODUTO enviado em destaque e sem distorcer a forma, as cores ou o rótulo.");
  if (p.hasLogo) lines.push("Aplique o LOGO enviado pequeno, em um canto, sem alterar o desenho.");

  lines.push(
    `Título principal (escreva exatamente, letra por letra): "${p.headline.trim()}"`,
  );
  if (p.subheadline.trim()) lines.push(`Subtítulo menor (escreva exatamente): "${p.subheadline.trim()}"`);
  lines.push(
    "Todo texto da imagem deve estar em português do Brasil, sem erros de grafia, sem palavras extras e com ótima legibilidade no celular.",
    "Deixe margem livre nas bordas superior e inferior para a interface do Instagram.",
  );

  const extras = p.elements.map((e) => ELEMENTS[e]).filter(Boolean);
  if (extras.length) lines.push(`Elementos adicionais: ${extras.join("; ")}.`);
  if (p.instructions?.trim()) lines.push(`Pedido adicional do usuário: ${p.instructions.trim()}`);

  lines.push(
    "Siga as políticas de anúncios da Meta: nada de antes/depois, promessas de resultado garantido, referências a características pessoais do espectador ou conteúdo sensível.",
  );
  return lines.join("\n");
}
