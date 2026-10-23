import type { CarouselData, CarouselFormat, CarouselLayer, CarouselScript, CarouselSlide } from "../../lib/types";

// Templates da Fábrica de Carrosséis. Cada um monta os slides (capa, conteúdo, CTA) a partir do roteiro.
// Os IDs batem com supabase/functions/_shared/carrosseis.ts (estilo de escrita do roteiro).

export const FORMATS: { id: CarouselFormat; label: string; height: number }[] = [
  { id: "1:1", label: "1:1", height: 1080 },
  { id: "4:5", label: "4:5", height: 1350 },
  { id: "3:4", label: "3:4", height: 1440 },
  { id: "9:16", label: "9:16", height: 1920 },
  { id: "16:9", label: "16:9", height: 608 },
];
export const BASE_W = 1080;
export const heightOf = (f: CarouselFormat) => FORMATS.find((x) => x.id === f)?.height ?? 1350;

export const FONTS = [
  { id: "Inter", label: "Inter" },
  { id: "Montserrat", label: "Montserrat" },
  { id: "Sora", label: "Sora" },
  { id: "Playfair Display", label: "Playfair (serifa)" },
  { id: "Anton", label: "Anton (impacto)" },
];

export const uid = () => Math.random().toString(36).slice(2, 10);

type Role = CarouselSlide["layout"];
type Texts = { title: string; body: string; alt: string };

function text(role: CarouselLayer["role"], t: string, p: Partial<CarouselLayer>): CarouselLayer {
  return { id: uid(), type: "text", role, text: t, x: 8, y: 10, w: 84, h: 20, rotation: 0, opacity: 1, size: 48, weight: 700, color: "#ffffff", align: "left", font: "Inter", lineHeight: 1.2, ...p };
}
function shape(p: Partial<CarouselLayer>): CarouselLayer {
  return { id: uid(), type: "shape", x: 0, y: 0, w: 100, h: 100, rotation: 0, opacity: 1, fill: "#000000", radius: 0, ...p };
}
function author(p: Partial<CarouselLayer>): CarouselLayer {
  return { id: uid(), type: "author", x: 6, y: 90, w: 60, h: 6, rotation: 0, opacity: 1, size: 30, color: "#ffffff", variant: "badge", ...p };
}
function bg(color: string, overlay = 0): CarouselSlide["bg"] {
  return { color, image: null, x: 50, y: 50, zoom: 1, overlay, overlayColor: "#000000" };
}

interface TemplateDef {
  id: string;
  name: string;
  description: string;
  build: (role: Role, t: Texts, i: number, total: number) => Omit<CarouselSlide, "id">;
}

const counter = (i: number, total: number, color: string) => text("label", `${i + 1}/${total}`, { x: 80, y: 4, w: 14, h: 4, size: 26, weight: 600, color, align: "right" });

export const TEMPLATES: TemplateDef[] = [
  {
    id: "storytelling",
    name: "Storytelling cinematográfico",
    description: "Fundo escuro com foto, título em serifa e narrativa que prende slide a slide.",
    build: (role, t, i, total) => {
      const layers: CarouselLayer[] = [];
      if (role === "capa") {
        layers.push(text("label", "UMA HISTÓRIA REAL", { y: 52, h: 5, size: 28, weight: 700, color: "#f5c451", align: "left", font: "Inter" }));
        layers.push(text("title", t.title, { y: 58, h: 22, size: 92, weight: 900, font: "Playfair Display", shadow: true, lineHeight: 1.05 }));
        layers.push(text("body", t.body, { y: 81, h: 8, size: 34, weight: 500, color: "#e5e5e5" }));
      } else if (role === "cta") {
        layers.push(text("title", t.title, { y: 30, h: 22, size: 76, weight: 900, font: "Playfair Display", align: "center", shadow: true }));
        layers.push(text("body", t.body, { y: 55, h: 16, size: 38, weight: 500, color: "#e5e5e5", align: "center" }));
        layers.push(text("label", "SALVE • COMPARTILHE", { y: 74, h: 5, size: 28, weight: 700, color: "#f5c451", align: "center" }));
      } else {
        layers.push(text("title", t.title, { y: 12, h: 20, size: 64, weight: 900, font: "Playfair Display", shadow: true, lineHeight: 1.1 }));
        layers.push(text("body", t.body, { y: 36, h: 40, size: 40, weight: 500, color: "#e5e5e5", lineHeight: 1.45 }));
      }
      layers.push(counter(i, total, "#ffffffaa"), author({}));
      return { layout: role, bg: bg("#0b0b10", 0.55), layers };
    },
  },
  {
    id: "twitter",
    name: "Formato Twitter/X",
    description: "Cada slide parece um tweet: foto, nome, @ e texto direto.",
    build: (role, t, i, total) => {
      const body = [t.title, t.body].filter(Boolean).join("\n\n");
      return {
        layout: role,
        bg: bg("#ffffff"),
        layers: [
          author({ x: 8, y: role === "capa" ? 30 : 12, w: 84, h: 9, size: 40, color: "#0f1419", variant: "tweet" }),
          text("body", body, { x: 8, y: role === "capa" ? 42 : 24, w: 84, h: 50, size: role === "capa" ? 60 : 50, weight: role === "capa" ? 700 : 500, color: "#0f1419", lineHeight: 1.35 }),
          counter(i, total, "#53647a"),
        ],
      };
    },
  },
  {
    id: "meme",
    name: "Meme",
    description: "Texto de topo, imagem no meio e a punchline embaixo.",
    build: (role, t, i, total) => ({
      layout: role,
      bg: bg("#ffffff"),
      layers: [
        text("title", t.title, { x: 5, y: 3, w: 90, h: 16, size: 64, weight: 400, font: "Anton", color: "#111111", align: "center", uppercase: true, lineHeight: 1.05 }),
        { id: uid(), type: "image", x: 5, y: 21, w: 90, h: 56, rotation: 0, opacity: 1, src: "", fit: "cover", radius: 16 },
        text("body", t.body, { x: 5, y: 79, w: 90, h: 14, size: 52, weight: 400, font: "Anton", color: "#111111", align: "center", uppercase: true, lineHeight: 1.05 }),
        counter(i, total, "#888888"),
        author({ x: 5, y: 94.5, w: 60, h: 4, size: 22, color: "#555555" }),
      ],
    }),
  },
  {
    id: "metadinha",
    name: "Metadinha",
    description: "Dois lados lado a lado: expectativa x realidade, iniciante x profissional.",
    build: (role, t, i, total) => {
      if (role !== "conteudo") {
        return {
          layout: role,
          bg: bg("#111111"),
          layers: [
            shape({ x: 50, w: 50, fill: "#6d5efc" }),
            text("title", t.title, { x: 8, y: 34, w: 84, h: 22, size: 80, weight: 900, font: "Montserrat", align: "center", lineHeight: 1.05 }),
            text("body", t.body, { x: 10, y: 58, w: 80, h: 14, size: 36, weight: 500, align: "center" }),
            counter(i, total, "#ffffffaa"),
            author({ x: 6, y: 91 }),
          ],
        };
      }
      return {
        layout: role,
        bg: bg("#111111"),
        layers: [
          shape({ x: 50, w: 50, fill: "#6d5efc" }),
          text("title", t.title, { x: 4, y: 30, w: 42, h: 24, size: 58, weight: 900, font: "Montserrat", align: "center", uppercase: true }),
          text("alt", t.alt, { x: 54, y: 30, w: 42, h: 24, size: 58, weight: 900, font: "Montserrat", align: "center", uppercase: true }),
          shape({ x: 6, y: 66, w: 88, h: 20, fill: "#000000", opacity: 0.55, radius: 24 }),
          text("body", t.body, { x: 10, y: 68, w: 80, h: 16, size: 34, weight: 500, align: "center", lineHeight: 1.35 }),
          counter(i, total, "#ffffffaa"),
          author({ x: 6, y: 91 }),
        ],
      };
    },
  },
  {
    id: "constroi",
    name: "Esse constrói / esse destrói",
    description: "Comparativo de hábitos: o que constrói x o que destrói.",
    build: (role, t, i, total) => {
      if (role !== "conteudo") {
        return {
          layout: role,
          bg: bg("#f5f5f4"),
          layers: [
            text("title", t.title, { y: 30, h: 26, size: 78, weight: 900, font: "Montserrat", color: "#111111", align: "center", lineHeight: 1.05 }),
            text("body", t.body, { x: 10, y: 58, w: 80, h: 14, size: 36, weight: 500, color: "#44403c", align: "center" }),
            counter(i, total, "#78716c"),
            author({ x: 6, y: 91, color: "#111111" }),
          ],
        };
      }
      return {
        layout: role,
        bg: bg("#f5f5f4"),
        layers: [
          shape({ x: 6, y: 8, w: 88, h: 34, fill: "#16a34a", radius: 32 }),
          text("label", "✅ ESSE CONSTRÓI", { x: 11, y: 11, w: 78, h: 5, size: 30, weight: 800, font: "Montserrat" }),
          text("title", t.title, { x: 11, y: 18, w: 78, h: 20, size: 54, weight: 800, font: "Montserrat", lineHeight: 1.15 }),
          shape({ x: 6, y: 46, w: 88, h: 34, fill: "#dc2626", radius: 32 }),
          text("label", "❌ ESSE DESTRÓI", { x: 11, y: 49, w: 78, h: 5, size: 30, weight: 800, font: "Montserrat" }),
          text("alt", t.alt, { x: 11, y: 56, w: 78, h: 20, size: 54, weight: 800, font: "Montserrat", lineHeight: 1.15 }),
          text("body", t.body, { x: 8, y: 82, w: 84, h: 8, size: 30, weight: 500, color: "#44403c", align: "center" }),
          counter(i, total, "#78716c"),
          author({ x: 6, y: 92.5, h: 5, size: 26, color: "#111111" }),
        ],
      };
    },
  },
];

// Slides (Fase 8): layouts 16:9 (1080 × 608 na base; o PDF sai em 2x). Os IDs batem com SLIDE_STYLE em
// supabase/functions/_shared/carrosseis.ts.
const slideCounter = (i: number, total: number, color: string) => text("label", `${i + 1}/${total}`, { x: 86, y: 5, w: 10, h: 6, size: 18, weight: 600, color, align: "right" });

export const SLIDE_TEMPLATES: TemplateDef[] = [
  {
    id: "dopamina",
    name: "Dopaminérgico",
    description: "Escuro, alto contraste, uma ideia por tela com destaque neon.",
    build: (role, t, i, total) => {
      const layers: CarouselLayer[] = [shape({ x: 7, y: 11, w: 7, h: 1.4, fill: "#a3e635", radius: 4 })];
      if (role === "capa") {
        layers.push(text("label", "APRESENTAÇÃO", { x: 7, y: 16, w: 60, h: 6, size: 20, weight: 800, color: "#a3e635", font: "Montserrat" }));
        layers.push(text("title", t.title, { x: 7, y: 26, w: 80, h: 44, size: 76, weight: 900, font: "Montserrat", lineHeight: 1.05 }));
        layers.push(text("body", t.body, { x: 7, y: 74, w: 70, h: 14, size: 26, weight: 500, color: "#d4d4d8" }));
      } else if (role === "cta") {
        layers.push(text("title", t.title, { x: 10, y: 24, w: 80, h: 34, size: 64, weight: 900, font: "Montserrat", align: "center", lineHeight: 1.1 }));
        layers.push(text("body", t.body, { x: 15, y: 62, w: 70, h: 18, size: 28, weight: 500, color: "#d4d4d8", align: "center" }));
      } else {
        layers.push(text("title", t.title, { x: 7, y: 16, w: 84, h: 34, size: 58, weight: 900, font: "Montserrat", lineHeight: 1.1 }));
        layers.push(text("body", t.body, { x: 7, y: 56, w: 80, h: 34, size: 28, weight: 500, color: "#d4d4d8", lineHeight: 1.45 }));
      }
      layers.push(slideCounter(i, total, "#71717a"), author({ x: 7, y: 90, w: 50, h: 6, size: 18, color: "#a1a1aa" }));
      return { layout: role, bg: bg("#0a0a12", 0.6), layers };
    },
  },
  {
    id: "impacto",
    name: "Impacto",
    description: "Uma frase gigante por slide. Ritmo de VSL e palestra.",
    build: (role, t, i, total) => ({
      layout: role,
      bg: bg(role === "cta" ? "#4f46e5" : "#111111", 0.55),
      layers: [
        text("title", t.title, { x: 8, y: 18, w: 84, h: 52, size: 84, weight: 900, font: "Montserrat", align: "center", lineHeight: 1.05, shadow: true }),
        text("body", t.body, { x: 15, y: 74, w: 70, h: 14, size: 26, weight: 500, color: "#e4e4e7", align: "center" }),
        slideCounter(i, total, "#71717a"),
      ],
    }),
  },
  {
    id: "aula",
    name: "Aula / Webinar",
    description: "Fundo claro, título e tópicos. Didático e fácil de ler.",
    build: (role, t, i, total) => {
      const layers: CarouselLayer[] = [shape({ x: 0, y: 0, w: 100, h: 2.5, fill: "#6d5efc" })];
      if (role === "capa") {
        layers.push(text("label", "AULA", { x: 8, y: 22, w: 40, h: 7, size: 22, weight: 800, color: "#6d5efc", font: "Montserrat" }));
        layers.push(text("title", t.title, { x: 8, y: 31, w: 80, h: 34, size: 64, weight: 800, color: "#111827", font: "Montserrat", lineHeight: 1.1 }));
        layers.push(text("body", t.body, { x: 8, y: 69, w: 70, h: 14, size: 26, weight: 500, color: "#4b5563" }));
      } else if (role === "cta") {
        layers.push(text("title", t.title, { x: 10, y: 26, w: 80, h: 30, size: 58, weight: 800, color: "#111827", font: "Montserrat", align: "center" }));
        layers.push(text("body", t.body, { x: 15, y: 60, w: 70, h: 20, size: 28, weight: 500, color: "#4b5563", align: "center" }));
      } else {
        layers.push(text("title", t.title, { x: 7, y: 10, w: 82, h: 18, size: 46, weight: 800, color: "#111827", font: "Montserrat" }));
        layers.push(text("body", t.body, { x: 7, y: 33, w: 82, h: 56, size: 30, weight: 500, color: "#374151", lineHeight: 1.55 }));
      }
      layers.push(slideCounter(i, total, "#9ca3af"), author({ x: 7, y: 90, w: 50, h: 6, size: 18, color: "#6b7280" }));
      return { layout: role, bg: bg("#ffffff"), layers };
    },
  },
  {
    id: "minimal",
    name: "Minimalista claro",
    description: "Elegante, serifa nos títulos e muito respiro.",
    build: (role, t, i, total) => ({
      layout: role,
      bg: bg("#f5f5f4"),
      layers: [
        text("title", t.title, { x: 9, y: role === "conteudo" ? 18 : 28, w: 76, h: 32, size: role === "conteudo" ? 54 : 66, weight: 700, font: "Playfair Display", color: "#1c1917", align: role === "cta" ? "center" : "left", lineHeight: 1.1 }),
        shape({ x: role === "cta" ? 45 : 9, y: role === "conteudo" ? 53 : 62, w: 10, h: 0.6, fill: "#a8a29e" }),
        text("body", t.body, { x: 9, y: role === "conteudo" ? 58 : 66, w: role === "cta" ? 82 : 70, h: 26, size: 26, weight: 500, color: "#57534e", align: role === "cta" ? "center" : "left", lineHeight: 1.5 }),
        slideCounter(i, total, "#a8a29e"),
      ],
    }),
  },
  {
    id: "vsl",
    name: "VSL (legenda gigante)",
    description: "Fundo preto e a frase falada em letras enormes.",
    build: (role, t, i, total) => ({
      layout: role,
      bg: bg("#000000", 0.6),
      layers: [
        text("title", t.title, { x: 6, y: 20, w: 88, h: 50, size: 80, weight: 900, font: "Montserrat", align: "center", uppercase: true, lineHeight: 1.05 }),
        text("body", t.body, { x: 10, y: 74, w: 80, h: 14, size: 40, weight: 900, font: "Montserrat", color: "#facc15", align: "center", uppercase: true }),
        slideCounter(i, total, "#52525b"),
      ],
    }),
  },
];

export const templateById = (id: string) => [...TEMPLATES, ...SLIDE_TEMPLATES].find((t) => t.id === id) ?? TEMPLATES[0];

export function buildSlides(templateId: string, script: CarouselScript): CarouselSlide[] {
  const tpl = templateById(templateId);
  return script.slides.map((s, i) => ({ id: uid(), ...tpl.build(s.role, s, i, script.slides.length), ...(s.notes ? { notes: s.notes } : {}) }));
}

// Textos atuais de um slide (para trocar o layout sem perder o que foi escrito)
export function textsOf(slide: CarouselSlide): Texts {
  const get = (role: string) => slide.layers.find((l) => l.role === role)?.text ?? "";
  return { title: get("title"), body: get("body"), alt: get("alt") };
}

export function relayout(templateId: string, slide: CarouselSlide, role: Role, i: number, total: number): CarouselSlide {
  const built = templateById(templateId).build(role, textsOf(slide), i, total);
  return { ...slide, layout: role, layers: built.layers, bg: { ...built.bg, image: slide.bg.image, x: slide.bg.x, y: slide.bg.y, zoom: slide.bg.zoom } };
}

export const SAMPLE_SLIDES: CarouselScript = {
  title: "Exemplo",
  caption: "",
  slides: [
    { role: "capa", title: "Por que 90% das aulas perdem a turma no minuto 7", body: "E o que fazer para prender até o fim", alt: "" },
    { role: "conteudo", title: "O cérebro procura novidade", body: "• Mude o ritmo a cada 3 slides\n• Uma ideia por tela\n• Pergunte antes de responder", alt: "" },
    { role: "cta", title: "Teste na sua próxima aula", body: "E me conte o resultado nos comentários", alt: "" },
  ],
};

// Atualiza o contador "N/total" depois de adicionar, remover ou mover slides
export function renumber(slides: CarouselSlide[]): CarouselSlide[] {
  return slides.map((s, i) => ({
    ...s,
    layers: s.layers.map((l) => (l.role === "label" && /^\d+\/\d+$/.test(l.text ?? "") ? { ...l, text: `${i + 1}/${slides.length}` } : l)),
  }));
}

export const SAMPLE_SCRIPT: CarouselScript = {
  title: "Exemplo",
  caption: "",
  slides: [
    { role: "capa", title: "Ele falhou mil vezes antes de acertar", body: "E foi isso que mudou tudo.", alt: "" },
    { role: "conteudo", title: "Cada erro era um dado", body: "Em vez de desistir, ele anotava o que não funcionava e testava de novo no dia seguinte.", alt: "Desistir no primeiro erro" },
    { role: "cta", title: "Qual foi o seu último 'erro útil'?", body: "Comente aqui e salve para lembrar.", alt: "" },
  ],
};

export function emptyData(name = "", handle = ""): CarouselData {
  return { author: { name, handle, avatar: null, show: true }, slides: [] };
}

export function blankSlides(templateId: string, kind: "carrossel" | "slides" = "carrossel"): CarouselSlide[] {
  return buildSlides(templateId, {
    title: "", caption: "",
    slides: kind === "slides"
      ? [
        { role: "capa", title: "Título da apresentação", body: "Subtítulo ou seu nome", alt: "" },
        { role: "conteudo", title: "Primeira ideia", body: "• Ponto 1\n• Ponto 2\n• Ponto 3", alt: "" },
        { role: "cta", title: "Obrigado!", body: "Próximo passo ou contato", alt: "" },
      ]
      : [
        { role: "capa", title: "Escreva o título da capa", body: "Um subtítulo que dá vontade de passar", alt: "" },
        { role: "conteudo", title: "Primeiro ponto", body: "Explique em poucas linhas.", alt: "O outro lado" },
        { role: "cta", title: "Comente QUERO", body: "e receba o material completo", alt: "" },
      ],
  });
}
