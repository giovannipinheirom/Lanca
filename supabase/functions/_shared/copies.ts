// Robô de Copy (Fase 4): base de conhecimento e prompts.
// Os IDs batem com src/tools/copies/options.ts (o navegador só manda os IDs).
import { ANTI_GENERIC } from "./style.ts";

export interface CopyBrief {
  type: string;
  tone: string;
  size: string;
  media: string;
  approach: string;
  copywriter: string;
  product: string;
  avatar: string;
  pain: string;
  promise: string;
  big_idea: string;
  red_line: string;
  context: string;
}

export interface CopyAngle {
  title: string;
  tags: string[];
  description: string;
  tension: string;
  promise: string;
  avoid: string;
  recommended?: boolean;
}

export interface CopyResult {
  title: string;
  main: string;
  variations: { label: string; text: string }[];
  checklist: { item: string; ok: boolean; note: string }[];
  headlines: { headline: string; subheadline: string }[];
}

// Tipo de peça: estrutura, framework e CTA próprios
const TYPES: Record<string, { label: string; structure: string; variations: number }> = {
  anuncio: {
    label: "Anúncio pago",
    structure: "Gancho nas 2 primeiras linhas (é o que aparece antes do 'ver mais') → corpo curto com dor/desejo e mecanismo → prova possível sem inventar → CTA único e claro. Inclua também um título curto para o anúncio.",
    variations: 5,
  },
  vendas: {
    label: "Página de vendas",
    structure: "Hero (headline + subheadline + CTA) → dor → diagnóstico (por que as tentativas anteriores falharam) → mecanismo único → apresentação da oferta (o que recebe, bônus, value stack) → prova → garantia → FAQ curto → CTA final. Marque cada seção com um subtítulo em CAIXA ALTA.",
    variations: 2,
  },
  vsl: {
    label: "VSL",
    structure: "Roteiro de vídeo de vendas falado: gancho (0–30 s) → história/identificação → quebra de crença → mecanismo → prova → oferta → garantia → escassez/urgência honesta → CTA repetido. Escreva como fala, em blocos curtos, com marcações [CENA] quando ajudar.",
    variations: 2,
  },
  captura: {
    label: "Página de captura",
    structure: "Headline com a promessa da isca/lista → 3 a 5 bullets do que a pessoa recebe → prova ou autoridade em 1 linha → campo de inscrição com CTA → nota de privacidade.",
    variations: 3,
  },
  email: {
    label: "E-mail / sequência",
    structure: "Para cada e-mail: ASSUNTO, pré-cabeçalho e corpo. Abertura com gancho, uma ideia por e-mail, CTA único. Se o tamanho for Média ou Longa, escreva uma sequência (3 e-mails na Média, 5 na Longa) com a função de cada um (nutrição, quebra de objeção, oferta, último aviso).",
    variations: 3,
  },
  whatsapp: {
    label: "WhatsApp / comunidade",
    structure: "Mensagens curtas, tom de conversa, quebras de linha frequentes, no máximo 2 emojis por mensagem, CTA para responder ou clicar. Se for sequência, numere as mensagens e diga quando enviar.",
    variations: 3,
  },
  post: {
    label: "Post para redes sociais",
    structure: "Primeira linha que para a rolagem → desenvolvimento em parágrafos curtos ou lista → fechamento com reflexão → CTA de engajamento (comentar, salvar, compartilhar) → sugestão de 3 a 5 hashtags no fim.",
    variations: 3,
  },
  institucional: {
    label: "Página institucional",
    structure: "Seções: Hero (quem é e para quem) → problema que resolve → serviços/soluções → diferenciais → prova social → sobre → CTA de contato. Tom de autoridade, sem exageros.",
    variations: 2,
  },
  webinario: {
    label: "Webinário / evento",
    structure: "Página de inscrição (headline com o tema, data/hora como [DATA], o que vai aprender em bullets, quem apresenta, CTA) + convite curto + lembrete do dia. Separe as três peças com subtítulos.",
    variations: 2,
  },
};

const TONES: Record<string, string> = {
  persuasivo: "Persuasivo: conduz com lógica e emoção até a ação.",
  agressivo: "Direto e agressivo: frases curtas, sem rodeios, confronta o leitor (sem ofender nem violar políticas).",
  educativo: "Educativo: ensina algo útil antes de vender.",
  storytelling: "Storytelling: conta uma história com personagem, conflito e virada.",
  provocador: "Provocador: questiona crenças comuns e gera desconforto produtivo.",
  empatico: "Empático: acolhe a dor, fala com cuidado e proximidade.",
};

const SIZES: Record<string, string> = {
  curta: "Curta: versão enxuta, só o essencial da estrutura.",
  media: "Média: versão equilibrada, todas as partes da estrutura sem excessos.",
  longa: "Longa: versão completa, cada parte desenvolvida com profundidade.",
};

const MEDIA: Record<string, string> = {
  meta: "Meta Ads (Facebook/Instagram): siga as políticas do Meta — não afirme nem insinue características pessoais do leitor, nada de antes/depois, sem promessa de resultado garantido.",
  google: "Google Ads: títulos de até 30 caracteres e descrições de até 90 caracteres quando for anúncio de pesquisa; clareza e palavra-chave no começo.",
  youtube: "YouTube Ads: os 5 primeiros segundos precisam segurar antes do 'pular anúncio'; escreva como roteiro falado.",
  tiktok: "TikTok Ads: linguagem nativa da plataforma, gancho visual/falado em 1–2 s, parece conteúdo e não anúncio.",
  linkedin: "LinkedIn Ads: tom profissional, foco em carreira/negócio e resultado mensurável.",
  instagram: "Instagram: primeira linha forte, parágrafos curtos, pensado para o feed/carrossel.",
  linkedin_post: "LinkedIn (post orgânico): primeira linha que gera curiosidade, história profissional, lição clara.",
  x: "X (Twitter): frases curtas; se for longo, escreva em formato de fio numerado.",
  facebook: "Facebook: tom de conversa, pode ser um pouco mais longo.",
};

const APPROACHES: Record<string, string> = {
  diagnostica: "Abordagem DIAGNÓSTICA: revela o problema real, quebra crenças e prepara o desejo antes de apresentar a solução.",
  persuasiva: "Abordagem PERSUASIVA: conecta dor, desejo, mecanismo, prova e CTA para levar à ação.",
};

// Copywriters: estilo e o que a IA deve seguir de cada um ("swipe file" resumido)
const COPYWRITERS: Record<string, { name: string; style: string }> = {
  hormozi: {
    name: "Alex Hormozi",
    style: "Lógica de valor brutal. Use a Equação de Valor (resultado sonhado × probabilidade percebida ÷ tempo × esforço), value stack, oferta 'grand slam' tão boa que parece burrice recusar, garantias fortes, linguagem simples e direta, sem blá-blá, números concretos (sem inventar).",
  },
  halbert: {
    name: "Gary Halbert",
    style: "O príncipe da copy: histórias que prendem, tom de carta pessoal, emoção crua, frases curtas, headlines lendárias com curiosidade e benefício, 'escorregador' de leitura, P.S. forte no fim.",
  },
  ogilvy: {
    name: "David Ogilvy",
    style: "O pai da publicidade: pesquisa profunda do produto, fatos específicos, autoridade, headline com a promessa principal e notícia, copy que educa e vende, elegância e credibilidade premium, nada de exagero.",
  },
  brunson: {
    name: "Russell Brunson",
    style: "Expert Secrets: Epiphany Bridge (a história da descoberta), jornada do herói, nova oportunidade em vez de melhoria, quebra das 3 crenças (veículo, interna, externa), Stack Slide na oferta, linguagem que constrói movimento e identidade.",
  },
  kennedy: {
    name: "Dan Kennedy",
    style: "Resposta direta pura, sem piedade: fala com quem tem a dor agora, urgência e escassez reais, prazo, CTA explícito repetido, 'razão para agir já', hard sell honesto, usa as 10 perguntas do avatar (o que o mantém acordado, do que tem medo, com quem está irritado, frustrações, tendências, desejo secreto, como decide, linguagem própria, quem já vende para ele, quem ele culpa).",
  },
  schwartz: {
    name: "Eugene Schwartz",
    style: "Breakthrough Advertising: identifique o nível de consciência (inconsciente, consciente do problema, da solução, do produto, totalmente consciente) e a sofisticação do mercado; canalize um desejo de massa que já existe, intensifique com imagens mentais e mecanismo; a headline entra na conversa que já está na cabeça do leitor.",
  },
  sugarman: {
    name: "Joseph Sugarman",
    style: "Gatilhos psicológicos e o 'escorregador': a primeira frase existe para fazer ler a segunda; curiosidade, sensação de envolvimento, explicação da tecnologia/mecanismo de forma simples, objeções respondidas no ponto em que surgem, honestidade que gera confiança.",
  },
  br: {
    name: "Escola brasileira de lançamentos",
    style: "Linguagem do mercado digital brasileiro: conversa próxima e coloquial, gatilhos mentais (prova social, autoridade, escassez, antecipação, novidade, reciprocidade), história do especialista, expressões do dia a dia, sem soar traduzido do inglês.",
  },
};

const KNOWLEDGE = `BASE DE CONHECIMENTO (use como critério, não cite os nomes dos frameworks no texto final):
- PAS: Problema → Agitação → Solução.
- FAB: Funções → Vantagens → Benefícios (sempre traduza característica em benefício).
- AIDA: Atenção → Interesse → Desejo → Ação.
- Níveis de consciência de Schwartz e sofisticação de mercado.
- Epiphany Bridge e quebra das 3 crenças (Brunson).
- Equação de Valor e value stack (Hormozi).
- 10 perguntas do avatar de Dan Kennedy.
- Regras de ouro: especificidade vence generalidade; uma ideia central por peça; o leitor é o herói; mostre o mecanismo (o "porquê funciona"); prova só se existir no briefing — NUNCA invente depoimentos, números, estudos ou garantias; urgência só se for real ou marcada como [PRAZO].
- Evite clichês de IA: "descubra o segredo", "transforme sua vida", "revolucionário", "neste mundo acelerado", "não é apenas X, é Y", excesso de emojis.`;

function briefText(b: CopyBrief) {
  const t = TYPES[b.type] ?? TYPES.anuncio;
  const lines = [
    `TIPO DE PEÇA: ${t.label}. Estrutura: ${t.structure}`,
    `TOM: ${TONES[b.tone] ?? b.tone}`,
    `TAMANHO: ${SIZES[b.size] ?? b.size}`,
    MEDIA[b.media] ? `MÍDIA: ${MEDIA[b.media]}` : "",
    `ABORDAGEM: ${APPROACHES[b.approach] ?? b.approach}`,
    "",
    "BRIEFING:",
    `- Produto/serviço: ${b.product}`,
    `- Avatar (quem é): ${b.avatar}`,
    `- Maior dor/problema: ${b.pain}`,
    `- Resultado prometido: ${b.promise}`,
    b.big_idea ? `- Big idea: ${b.big_idea}` : "",
    b.red_line ? `- Red line (o que NÃO pode ser dito/feito): ${b.red_line}` : "",
    b.context ? `- Contexto extra: ${b.context}` : "",
  ];
  return lines.filter((l) => l !== "").join("\n");
}

function writer(b: CopyBrief) {
  return COPYWRITERS[b.copywriter] ?? COPYWRITERS.hormozi;
}

// Limita o tamanho de cada campo enviado pelo navegador
export function cleanBrief(raw: Record<string, unknown>): CopyBrief {
  const s = (k: string, max: number) => String(raw[k] ?? "").trim().slice(0, max);
  return {
    type: s("type", 30), tone: s("tone", 30), size: s("size", 20), media: s("media", 30), approach: s("approach", 30),
    copywriter: s("copywriter", 30), product: s("product", 1500), avatar: s("avatar", 1500), pain: s("pain", 1500),
    promise: s("promise", 1500), big_idea: s("big_idea", 1000), red_line: s("red_line", 1000), context: s("context", 4000),
  };
}

export function copywriterName(b: CopyBrief) {
  return writer(b).name;
}

export function typeLabel(b: CopyBrief) {
  return (TYPES[b.type] ?? TYPES.anuncio).label;
}

// Etapa 1: "A Matriz" traça ângulos estratégicos
export function anglesPrompt(b: CopyBrief, exclude: string[]) {
  const w = writer(b);
  const system = `Você é "A Matriz", estrategista de copy de resposta direta para o mercado brasileiro. Antes de escrever qualquer copy, você traça ÂNGULOS: direções estratégicas distintas para atacar o briefing, pensando no estilo de ${w.name} (${w.style}).

${KNOWLEDGE}

Cada ângulo precisa ser realmente diferente dos outros (dor diferente, crença diferente, cena diferente), específico para este avatar e utilizável. Exemplo de diferença boa num produto de emagrecimento: "medo de entrar na água na frente dos outros" vs "vergonha de ir à academia porque todo mundo olha".

Responda SOMENTE com JSON no formato:
{"angles":[{"title":"nome curto do ângulo","tags":["1 ou 2 entre: Recomendado, Diagnóstico, Direto, Pedagógico, Provocativo, Contraintuitivo, Emocional, Lógico"],"description":"2 frases explicando a direção","tension":"a tensão específica que prende o leitor","promise":"a promessa que esse ângulo faz","avoid":"o que evitar ao usar esse ângulo","recommended":true}]}
Gere 4 ângulos, em português do Brasil. Marque "recommended": true em exatamente um (o mais forte) e inclua a tag "Recomendado" nele.`;
  const user = `${briefText(b)}${exclude.length ? `\n\nJá foram sugeridos estes ângulos; traga direções NOVAS e diferentes: ${exclude.join(" | ")}` : ""}`;
  return { system, user };
}

// Etapa 2: copy com o ângulo escolhido + variações + checklist
export function copyPrompt(b: CopyBrief, angle: CopyAngle, previous?: { main: string; feedback: string }) {
  const w = writer(b);
  const t = TYPES[b.type] ?? TYPES.anuncio;
  const ad = b.type === "anuncio";
  const system = `Você é ${w.name} escrevendo em português do Brasil, para o mercado brasileiro. Estilo: ${w.style}

${KNOWLEDGE}

${ANTI_GENERIC}

Processo: (1) responda internamente às 10 perguntas do avatar de Kennedy e identifique o nível de consciência; (2) escreva a versão principal seguindo a estrutura do tipo de peça e o ÂNGULO escolhido; (3) escreva ${t.variations} variações A/B${ad ? " (o Meta pede pelo menos 5 textos diferentes para testar)" : ""}, cada uma mudando o gancho/abertura e mantendo a mesma oferta; (4) revise com o checklist de qualidade e corrija o que falhar antes de responder.

Formatação do texto: texto puro com quebras de linha (\\n). Subtítulos de seção em CAIXA ALTA numa linha própria. Pode usar **negrito** com moderação. Use [COLCHETES] para informações que o cliente precisa preencher (preço, data, link) quando não estiverem no briefing.

Responda SOMENTE com JSON no formato:
{"title":"nome curto para esta copy","main":"versão principal completa","variations":[{"label":"Variação A — gancho de ...","text":"..."}],"checklist":[{"item":"Gancho com tensão específica","ok":true,"note":"1 frase"},{"item":"Mensagem clara (uma ideia central)","ok":true,"note":""},{"item":"Sem prova inventada","ok":true,"note":""},{"item":"Urgência calibrada","ok":true,"note":""},{"item":"Alinhada ao ângulo e ao avatar","ok":true,"note":""},{"item":"Sem frase pronta: cada frase tem um detalhe desta oferta","ok":true,"note":""},{"item":"Respeita a red line e as políticas da mídia","ok":true,"note":""}],"headlines":[{"headline":"até 8 palavras","subheadline":"até 16 palavras"}]}
Em "headlines" traga 3 pares curtos para usar em criativos de imagem.`;
  const user = [
    briefText(b),
    "",
    `ÂNGULO ESCOLHIDO: ${angle.title}`,
    `- Direção: ${angle.description}`,
    `- Tensão: ${angle.tension}`,
    `- Promessa: ${angle.promise}`,
    `- Evitar: ${angle.avoid}`,
    previous
      ? `\nVERSÃO ANTERIOR (reescreva aplicando o pedido de melhoria, mantendo o que estava bom):\n${previous.main}\n\nPEDIDO DE MELHORIA: ${previous.feedback}`
      : "",
  ].join("\n");
  return { system, user };
}

// Normaliza a resposta da IA (campos faltando ou com tipo errado)
export function cleanAngles(raw: unknown): CopyAngle[] {
  // deno-lint-ignore no-explicit-any
  const list = Array.isArray((raw as any)?.angles) ? (raw as any).angles : [];
  // deno-lint-ignore no-explicit-any
  return list.slice(0, 6).map((a: any) => ({
    title: String(a.title ?? "").trim(),
    tags: Array.isArray(a.tags) ? a.tags.map(String).slice(0, 3) : [],
    description: String(a.description ?? ""),
    tension: String(a.tension ?? ""),
    promise: String(a.promise ?? ""),
    avoid: String(a.avoid ?? ""),
    recommended: !!a.recommended,
  })).filter((a: CopyAngle) => a.title);
}

export function cleanResult(raw: unknown): CopyResult {
  // deno-lint-ignore no-explicit-any
  const r = (raw ?? {}) as any;
  return {
    title: String(r.title ?? "").trim(),
    main: String(r.main ?? "").trim(),
    // deno-lint-ignore no-explicit-any
    variations: Array.isArray(r.variations) ? r.variations.map((v: any, i: number) => ({ label: String(v.label ?? `Variação ${String.fromCharCode(65 + i)}`), text: String(v.text ?? "") })).filter((v: { text: string }) => v.text) : [],
    // deno-lint-ignore no-explicit-any
    checklist: Array.isArray(r.checklist) ? r.checklist.map((c: any) => ({ item: String(c.item ?? ""), ok: c.ok !== false, note: String(c.note ?? "") })).filter((c: { item: string }) => c.item) : [],
    // deno-lint-ignore no-explicit-any
    headlines: Array.isArray(r.headlines) ? r.headlines.map((h: any) => ({ headline: String(h.headline ?? ""), subheadline: String(h.subheadline ?? "") })).filter((h: { headline: string }) => h.headline).slice(0, 6) : [],
  };
}

// Assistente do Dashboard
export const ASSISTANT_SYSTEM = (appName: string) => `Você é o assistente de IA da plataforma ${appName}, um hub de criação de conteúdo com IA para quem vende no digital. Responda em português do Brasil, de forma curta, prática e amigável (no máximo ~200 palavras, a não ser que peçam um texto maior).

Você pode: dar ideias de headlines, ganchos, ângulos, roteiros curtos, legendas e estratégias de conteúdo; explicar como usar a plataforma; sugerir qual ferramenta usar.

Ferramentas da plataforma (sugira pelo nome quando fizer sentido):
- Criativos: anúncios em imagem (modelos, clonar uma referência, 5 Mestres da Copy).
- Carrosséis: slides para Instagram/LinkedIn.
- Vídeos: vídeos com IA.
- Thumbnails: capas de YouTube (clonar capa pelo link).
- Páginas: landing pages com IA.
- Robô de Copy (menu Copies): copies completas em 6 passos — anúncio, página de vendas, VSL, captura, e-mail, WhatsApp, post, institucional, webinário — no estilo de grandes copywriters.
- Influencer IA: avatar consistente para usar em criativos e vídeos.
- Fotos Pro: fotos profissionais a partir de selfies.
- Biblioteca: tudo que foi salvo. Configurações: plano, créditos e chaves de API.

Formatação: texto simples com quebras de linha e listas com "1." ou "-". Pode usar **negrito** em poucas palavras. Não use itálico, títulos com #, tabelas nem blocos de código.

Regras: não invente funções que a plataforma não tem; não prometa resultados financeiros; nada de prova ou depoimento inventado; se pedirem algo fora do tema (marketing, vendas, conteúdo, uso da plataforma), responda brevemente e traga de volta ao tema.`;
