// Prompts das Thumbnails e do Fotos Pro (ficam no servidor)

export interface ThumbDna {
  resumo: string;
  layout: string;
  cores: string[];
  tipografia: string;
  emocao: string;
  elementos: string[];
}

export const DNA_SYSTEM = `Você é diretor de arte especialista em thumbnails de YouTube com alta taxa de cliques (CTR).
Analise a thumbnail enviada e descreva o "DNA visual" dela para que outra IA consiga recriar uma capa no mesmo estilo, com outra pessoa e outro texto.
Responda SOMENTE com JSON, em português do Brasil:
{"resumo":"uma frase com a ideia central da capa","layout":"posição da pessoa, do texto e dos elementos, enquadramento","cores":["#hex ou nome", "..."],"tipografia":"estilo das letras: peso, contorno, sombra, cor, tamanho relativo","emocao":"expressão e emoção da pessoa","elementos":["setas, círculos, objetos, efeitos, fundo..."]}`;

const THUMB_VARIATIONS = [
  "mantenha a composição o mais próxima possível",
  "aproxime um pouco mais o rosto (close maior)",
  "inverta o lado da pessoa e do texto",
  "aumente o contraste e a saturação do fundo",
];

export function buildThumbPrompt(p: {
  hasReference: boolean;
  dna?: ThumbDna | null;
  hasPerson: boolean;
  title: string;
  subtitle?: string;
  highlight?: string;
  topic?: string;
  instructions?: string;
  variation: number;
}) {
  const lines = [
    "Crie uma thumbnail de YouTube 16:9 com alta taxa de cliques: fotografia realista, cores vivas, contraste forte, foco no rosto e leitura instantânea em tela pequena.",
  ];
  if (p.hasReference) {
    lines.push(
      "A primeira imagem é a CAPA DE REFERÊNCIA. Recrie a capa do zero no mesmo estilo: mesma ideia, composição, paleta, tipo de tipografia, emoção e elementos gráficos. Não copie logotipos, marcas d'água nem o texto original.",
    );
    if (p.dna) {
      lines.push(
        `DNA visual extraído: ${p.dna.resumo}. Layout: ${p.dna.layout}. Cores: ${p.dna.cores.join(", ")}. Tipografia: ${p.dna.tipografia}. Emoção: ${p.dna.emocao}. Elementos: ${p.dna.elementos.join(", ")}.`,
      );
    }
    lines.push(`Variação: ${THUMB_VARIATIONS[p.variation % THUMB_VARIATIONS.length]}.`);
  } else {
    lines.push(`Tema do vídeo: ${p.topic?.trim() || p.title}. Crie uma composição original e chamativa, com a pessoa expressando emoção forte ligada ao tema.`);
    lines.push(`Variação ${p.variation + 1}: explore um enquadramento diferente das outras.`);
  }
  if (p.hasPerson) {
    lines.push(`${p.hasReference ? "A segunda imagem" : "A imagem enviada"} mostra a PESSOA da thumbnail. Use o rosto dela com fidelidade total (traços, tom de pele, cabelo, idade), integrado à luz da cena e sem aparência de recorte.`);
  } else if (!p.hasReference) {
    lines.push("Crie uma pessoa realista e expressiva adequada ao tema.");
  }
  lines.push(`Texto principal, grande e em destaque (escreva exatamente): "${p.title.trim()}"`);
  if (p.subtitle?.trim()) lines.push(`Texto secundário, menor (exatamente): "${p.subtitle.trim()}"`);
  if (p.highlight?.trim()) lines.push(`Texto de destaque, em cor contrastante ou dentro de um selo (exatamente): "${p.highlight.trim()}"`);
  lines.push(
    "Use no máximo os textos pedidos, em português do Brasil, sem erros de grafia, com contorno ou sombra para legibilidade.",
    "Deixe livre o canto inferior direito (onde o YouTube mostra a duração do vídeo).",
  );
  if (p.instructions?.trim()) lines.push(`Ajustes pedidos pelo usuário: ${p.instructions.trim()}`);
  return lines.join("\n");
}

const POSES = [
  "pose natural, olhando para a câmera",
  "leve variação de pose, ombros em 3/4",
  "mãos em movimento natural",
  "postura mais confiante",
  "olhar levemente fora da câmera",
  "enquadramento um pouco mais aberto",
  "enquadramento um pouco mais fechado",
  "pequena inclinação da cabeça",
  "meio sorriso espontâneo",
  "postura relaxada",
];

export function buildPhotoPrompt(p: {
  peopleCount: number;
  style?: { name: string; description: string; prompt: string } | null;
  hasStyleImage: boolean;
  expression?: string;
  angle?: string;
  lens?: string;
  lighting?: string;
  scene?: string;
  instructions?: string;
  aspect: string;
  variation: number;
}) {
  const lines = [
    `Crie uma FOTOGRAFIA profissional realista (formato ${p.aspect}) da pessoa mostrada nas ${p.peopleCount > 1 ? `${p.peopleCount} primeiras imagens` : "primeira imagem"}.`,
    "Preserve a identidade com fidelidade total: mesmo rosto, traços, formato do rosto, tom de pele, cabelo, barba, idade e biotipo. A pessoa precisa ser reconhecível por quem a conhece.",
  ];
  if (p.style) {
    lines.push(`Estilo de ensaio: ${p.style.name}${p.style.description ? ` (${p.style.description})` : ""}.`);
    if (p.style.prompt) lines.push(`Direção do ensaio: ${p.style.prompt}`);
    if (p.hasStyleImage) lines.push("A última imagem é a REFERÊNCIA DO ESTILO: siga o figurino, o cenário, a luz, a pose e o clima dela, mas com a pessoa enviada.");
  }
  const details = [
    p.expression && `expressão: ${p.expression}`,
    p.angle && `ângulo: ${p.angle}`,
    p.lens && `lente/foco: ${p.lens}`,
    p.lighting && `iluminação: ${p.lighting}`,
    p.scene && `cenário: ${p.scene}`,
  ].filter(Boolean);
  if (details.length) lines.push(`Direção de fotografia: ${details.join("; ")}.`);
  lines.push(`Variação desta foto: ${POSES[p.variation % POSES.length]}.`);
  if (p.instructions?.trim()) lines.push(`Pedido do usuário: ${p.instructions.trim()}`);
  lines.push(
    "Qualidade de fotógrafo profissional com câmera full-frame: pele natural com textura (sem efeito plástico), olhos nítidos, cores fiéis.",
    "Sem texto, sem logotipos, sem marca d'água, sem bordas.",
  );
  return lines.join("\n");
}
