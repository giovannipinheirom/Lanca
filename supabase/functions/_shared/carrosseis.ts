// Carrosséis (Fase 6): prompts do roteiro, da legenda e das imagens dos slides.
// Os IDs de template batem com src/tools/carrosseis/templates.ts.

export const CAPTION_COST = 1; // créditos por "Legenda IA" avulsa (o roteiro já vem com legenda)

const TEMPLATE_STYLE: Record<string, string> = {
  storytelling: "STORYTELLING CINEMATOGRÁFICO: conte a história real e verificável de uma pessoa ou acontecimento (ex.: Thomas Edison e as mil tentativas) que ilustra o tema. Capa com título curto e intrigante; cada slide avança a narrativa com um gancho para o próximo; o penúltimo traz a virada/lição; o último liga a lição ao leitor e faz o CTA. Não invente fatos históricos: se não tiver certeza, use uma história ilustrativa assumida (\"imagine...\").",
  twitter: "FORMATO TWITTER/X: cada slide é um tweet em primeira pessoa, frases curtas, opinião forte e prática, tom de conversa. Sem hashtags no slide. Capa = tweet-gancho; último = CTA.",
  meme: "MEME: humor com situações que o público vive. Cada slide tem um texto de topo curto (\"Quando você...\") em title e a reação/punchline em body. Use humor leve, sem ofender ninguém. Último slide com CTA divertido.",
  metadinha: "METADINHA (dois lados): cada slide de conteúdo compara dois lados lado a lado — title = lado A (ex.: \"Expectativa\" / \"Iniciante\"), alt = lado B (ex.: \"Realidade\" / \"Profissional\"), body = explicação curta. Capa apresenta a comparação.",
  constroi: "ESSE CONSTRÓI / ESSE DESTRÓI (comparativo): cada slide de conteúdo traz um hábito que constrói (title) e o hábito oposto que destrói (alt), com body curto explicando o porquê. NÃO escreva \"Esse constrói\"/\"Esse destrói\" no title nem no alt (o slide já mostra essas etiquetas). Capa: \"Hábitos que constroem x hábitos que destroem [tema]\".",
};

// Slides (Fase 8): mesmo motor, roteiro de apresentação com notas do apresentador
const SLIDE_STYLE: Record<string, string> = {
  dopamina: "SLIDES DOPAMINÉRGICOS (escuro, alto contraste): uma ideia por tela, frases curtas e fortes, números e contrastes, perguntas que abrem curiosidade, quebras de padrão a cada 3–4 slides.",
  impacto: "IMPACTO: uma única frase grande por slide (title), quase sem body. Ritmo de VSL: cada tela é uma batida da narrativa.",
  aula: "AULA / WEBINAR: título claro + até 3 tópicos curtos no body (um por linha, começando com •). Didático, exemplos concretos, recapitulação antes do CTA.",
  minimal: "MINIMALISTA CLARO: título curto e um parágrafo curto de apoio. Elegante, profissional, bom para palestras e apresentações de vendas.",
  vsl: "VSL (legenda gigante): o title é a frase que será falada naquele momento, em letras grandes; body vazio ou uma palavra de destaque. Segue a estrutura de VSL: gancho, problema, agitação, mecanismo, prova possível, oferta, garantia, CTA.",
};

const GOALS: Record<string, string> = {
  aula: "aula ou módulo de curso", webinar: "webinar ao vivo", vsl: "VSL (vídeo de vendas em slides)",
  vendas: "apresentação de vendas / pitch", palestra: "palestra", conteudo: "conteúdo para redes ou YouTube",
};

export interface ScriptInput {
  kind: "carrossel" | "slides";
  topic: string;
  copy: string;
  template: string;
  count: number;
  tone: string;
  cta: string;
  author: string;
  goal: string;
}

export function cleanScriptInput(raw: Record<string, unknown>): ScriptInput {
  const s = (k: string, max: number) => String(raw[k] ?? "").trim().slice(0, max);
  const kind = s("kind", 20) === "slides" ? "slides" : "carrossel";
  const styles = kind === "slides" ? SLIDE_STYLE : TEMPLATE_STYLE;
  return {
    kind,
    topic: s("topic", 2000),
    copy: s("copy", kind === "slides" ? 40000 : 15000),
    template: styles[s("template", 30)] ? s("template", 30) : kind === "slides" ? "dopamina" : "storytelling",
    count: Math.min(Math.max(Number(raw.count) || 7, 3), kind === "slides" ? 30 : 12),
    tone: s("tone", 60),
    cta: s("cta", 300),
    author: s("author", 80),
    goal: GOALS[s("goal", 20)] ? s("goal", 20) : "aula",
  };
}

export function slidesPrompt(i: ScriptInput) {
  const system = `Você roteiriza apresentações em slides que prendem a atenção até o último slide ("slides dopaminérgicos"), em português do Brasil.

Princípios: uma ideia por slide; texto grande e curto (title até ~10 palavras, body até ~30 palavras); loops de curiosidade ("mas tem um detalhe..."); contraste e números concretos quando existirem no material; quebra de padrão a cada 3–4 slides (pergunta, frase de impacto, mudança de ritmo); nada de prova ou dado inventado; sem clichês de IA.

ESTILO: ${SLIDE_STYLE[i.template]}
OBJETIVO: ${GOALS[i.goal]}.

Para CADA slide escreva também "notes": o que o apresentador fala naquele slide (2 a 5 frases naturais, tom de conversa).

Responda SOMENTE com JSON no formato:
{"title":"nome da apresentação","slides":[{"role":"capa","title":"...","body":"...","alt":"","notes":"..."},{"role":"conteudo","title":"...","body":"...","alt":"","notes":"..."},{"role":"cta","title":"...","body":"...","alt":"","notes":"..."}],"caption":"descrição curta da apresentação para publicar (2 a 3 frases)"}
Exatamente ${i.count} slides: o primeiro com role "capa", o último com role "cta" e os demais "conteudo".`;
  const user = [
    `TEMA: ${i.topic || "(use o material abaixo)"}`,
    i.copy ? `MATERIAL BASE (roteiro, transcrição, copy ou tópicos — transforme em slides, sem perder o conteúdo importante):\n${i.copy}` : "",
    i.tone ? `TOM: ${i.tone}` : "",
    i.cta ? `CHAMADA FINAL: ${i.cta}` : "",
    i.author ? `APRESENTADOR: ${i.author}` : "",
  ].filter(Boolean).join("\n\n");
  return { system, user };
}

const COMMON = `Regras para texto de carrossel (Instagram/LinkedIn), em português do Brasil:
- Texto curto por slide: title com no máximo ~10 palavras; body com no máximo ~35 palavras (na capa, no máximo 12). Leitura rápida no celular.
- Um gancho forte na capa; cada slide faz querer passar para o próximo.
- Nada de prova, número ou depoimento inventado. Sem clichês de IA ("descubra o segredo", "transforme sua vida").
- Siga as políticas das redes: sem prometer resultado garantido, sem atacar características pessoais do leitor.`;

export function scriptPrompt(i: ScriptInput) {
  const system = `Você é roteirista de carrosséis virais para criadores e negócios digitais.

${COMMON}

ESTILO DO TEMPLATE: ${TEMPLATE_STYLE[i.template]}

Responda SOMENTE com JSON no formato:
{"title":"nome curto do carrossel","slides":[{"role":"capa","title":"...","body":"...","alt":""},{"role":"conteudo","title":"...","body":"...","alt":"..."},{"role":"cta","title":"...","body":"...","alt":""}],"caption":"legenda pronta para o post, com quebras de linha, CTA e 3 a 6 hashtags no fim"}
Exatamente ${i.count} slides: o primeiro com role "capa", o último com role "cta" e os demais "conteudo". "alt" só é usado nos formatos de comparação (senão string vazia).`;
  const user = [
    `TEMA: ${i.topic || "(use a copy abaixo)"}`,
    i.copy ? `COPY / CONTEÚDO BASE (transforme em slides):\n${i.copy}` : "",
    i.tone ? `TOM: ${i.tone}` : "",
    i.cta ? `CTA DO ÚLTIMO SLIDE: ${i.cta}` : "CTA DO ÚLTIMO SLIDE: peça para comentar uma palavra-chave para receber algo relacionado ao tema, ou para salvar e compartilhar.",
    i.author ? `AUTOR (fala em primeira pessoa quando fizer sentido): ${i.author}` : "",
  ].filter(Boolean).join("\n\n");
  return { system, user };
}

export interface ScriptSlide {
  role: "capa" | "conteudo" | "cta";
  title: string;
  body: string;
  alt: string;
  notes: string;
}

export function cleanScript(raw: unknown, count: number) {
  // deno-lint-ignore no-explicit-any
  const r = (raw ?? {}) as any;
  // deno-lint-ignore no-explicit-any
  const slides: ScriptSlide[] = (Array.isArray(r.slides) ? r.slides : []).slice(0, 30).map((s: any, i: number, all: unknown[]) => ({
    role: i === 0 ? "capa" : i === all.length - 1 ? "cta" : "conteudo",
    title: String(s.title ?? "").trim().slice(0, 200),
    body: String(s.body ?? "").trim().slice(0, 600),
    alt: String(s.alt ?? "").trim().slice(0, 200),
    notes: String(s.notes ?? "").trim().slice(0, 1500),
  })).filter((s: ScriptSlide) => s.title || s.body);
  return { title: String(r.title ?? "").trim().slice(0, 120), slides: slides.slice(0, count), caption: String(r.caption ?? "").trim().slice(0, 3000) };
}

export function captionPrompt(slides: { title: string; body: string }[], tone: string, cta: string) {
  return {
    system: `Você escreve legendas para carrosséis do Instagram em português do Brasil: primeira linha que gera curiosidade, 3 a 6 parágrafos curtos que complementam (não repetem) os slides, CTA claro e 3 a 6 hashtags relevantes no fim. Sem clichês de IA, sem prometer resultado garantido. Responda só com a legenda (texto puro, sem markdown).`,
    user: `SLIDES:\n${slides.map((s, i) => `${i + 1}. ${s.title} — ${s.body}`).join("\n")}\n\n${tone ? `TOM: ${tone}\n` : ""}${cta ? `CTA: ${cta}` : ""}`,
  };
}

export function imagePrompt(prompt: string) {
  return `Imagem para slide de carrossel do Instagram: ${prompt}.
Fotografia ou ilustração de alta qualidade, composição limpa com área livre para texto, iluminação cinematográfica.
NÃO escreva nenhum texto, letra, logo ou marca d'água na imagem.`;
}
