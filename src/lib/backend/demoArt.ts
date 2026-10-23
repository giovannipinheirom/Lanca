// Imagens simuladas do modo demonstração: sem IA, desenhadas no navegador,
// só para testar o fluxo (lote, biblioteca, créditos) antes de conectar o Supabase.
import type { CarouselScript, CopyAngle, CopyBrief, CopyResult, CopyVariation, CreativeRequest, PhotoRequest, ThumbDna, ThumbRequest } from "../types";

const PALETTES = [
  ["#3b0764", "#a21caf", "#f0abfc"],
  ["#0c4a6e", "#0284c7", "#7dd3fc"],
  ["#451a03", "#b45309", "#fcd34d"],
  ["#052e16", "#15803d", "#86efac"],
  ["#450a0a", "#b91c1c", "#fca5a5"],
  ["#1e1b4b", "#4f46e5", "#a5b4fc"],
];

const SIZES: Record<CreativeRequest["aspect"], [number, number]> = {
  "1:1": [540, 540],
  "4:5": [432, 540],
  "9:16": [360, 640],
  "16:9": [640, 360],
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}

export async function renderMockCreative(req: CreativeRequest, editOf?: string): Promise<string> {
  const [w, h] = SIZES[req.aspect];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const [c1, c2, c3] = PALETTES[req.variation % PALETTES.length];

  if (editOf) {
    // "Editar": reaproveita a imagem anterior com um filtro, para simular a alteração
    const base = await loadImage(editOf);
    ctx.filter = "hue-rotate(40deg) saturate(1.2)";
    ctx.drawImage(base, 0, 0, w, h);
    ctx.filter = "none";
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const ref = req.reference ?? null;
    if (ref) {
      const img = await loadImage(`data:${ref.mime};base64,${ref.data}`).catch(() => null);
      if (img) {
        ctx.globalAlpha = 0.25;
        drawCover(ctx, img, 0, 0, w, h);
        ctx.globalAlpha = 1;
      }
    }

    const person = req.people[0];
    if (person) {
      const img = await loadImage(`data:${person.mime};base64,${person.data}`).catch(() => null);
      if (img) {
        const pw = w * 0.62;
        const ph = h * 0.62;
        drawCover(ctx, img, w - pw, h - ph, pw, ph);
        const fade = ctx.createLinearGradient(w - pw, 0, w - pw + 60, 0);
        fade.addColorStop(0, c2);
        fade.addColorStop(1, "transparent");
        ctx.fillStyle = fade;
        ctx.fillRect(w - pw, h - ph, 60, ph);
      }
    } else {
      ctx.fillStyle = c3;
      ctx.globalAlpha = 0.35;
      ctx.beginPath();
      ctx.arc(w * 0.7, h * 0.72, Math.min(w, h) * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // Textos
  const pad = w * 0.07;
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "rgba(0,0,0,.45)";
  ctx.shadowBlur = 12;
  ctx.font = `800 ${Math.round(w * 0.085)}px Sora, Inter, sans-serif`;
  let y = h * 0.16;
  for (const line of wrap(ctx, (req.headline || "Criativo").toUpperCase(), w - pad * 2).slice(0, 4)) {
    ctx.fillText(line, pad, y);
    y += w * 0.095;
  }
  if (req.subheadline) {
    ctx.font = `500 ${Math.round(w * 0.042)}px Inter, sans-serif`;
    ctx.fillStyle = c3;
    y += w * 0.01;
    for (const line of wrap(ctx, req.subheadline, w * 0.6).slice(0, 3)) {
      ctx.fillText(line, pad, y);
      y += w * 0.055;
    }
  }
  ctx.shadowBlur = 0;

  if (req.elements.includes("cta")) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(pad, h - pad - 40, 130, 34);
    ctx.fillStyle = c1;
    ctx.font = `700 14px Inter, sans-serif`;
    ctx.fillText("Saiba mais", pad + 22, h - pad - 18);
  }
  if (req.elements.includes("estrelas")) {
    ctx.fillStyle = "#facc15";
    ctx.font = `20px sans-serif`;
    ctx.fillText("★★★★★", pad, h - pad - 52);
  }

  if (req.logo) {
    const logo = await loadImage(`data:${req.logo.mime};base64,${req.logo.data}`).catch(() => null);
    if (logo) ctx.drawImage(logo, w - pad - 44, pad - 10, 44, 44 * (logo.height / logo.width));
  }

  ctx.fillStyle = "rgba(255,255,255,.55)";
  ctx.font = `600 10px Inter, sans-serif`;
  ctx.fillText("PRÉVIA DE DEMONSTRAÇÃO · SEM IA", pad, h - 10);

  return canvas.toDataURL("image/jpeg", 0.82);
}

export async function renderMockThumb(req: ThumbRequest): Promise<string> {
  const [w, h] = [640, 360];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const [c1, c2, c3] = PALETTES[(req.variation + 4) % PALETTES.length];
  const grad = ctx.createRadialGradient(w * 0.3, h * 0.5, 20, w * 0.3, h * 0.5, w * 0.8);
  grad.addColorStop(0, c2);
  grad.addColorStop(1, c1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Só imagens enviadas pelo usuário (links do YouTube não podem ser desenhados aqui)
  if (req.reference) {
    const ref = await loadImage(`data:${req.reference.mime};base64,${req.reference.data}`).catch(() => null);
    if (ref) {
      ctx.globalAlpha = 0.3;
      drawCover(ctx, ref, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }
  }
  const left = req.variation % 2 === 1;
  if (req.person) {
    const img = await loadImage(`data:${req.person.mime};base64,${req.person.data}`).catch(() => null);
    if (img) drawCover(ctx, img, left ? 0 : w * 0.52, 0, w * 0.48, h);
  } else {
    ctx.fillStyle = c3;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(left ? w * 0.25 : w * 0.75, h * 0.6, h * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  const x = left ? w * 0.52 : 28;
  ctx.font = `900 ${Math.round(w * 0.075)}px Sora, Inter, sans-serif`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#000";
  ctx.fillStyle = "#fff";
  let y = h * 0.3;
  for (const line of wrap(ctx, req.title.toUpperCase(), w * 0.46).slice(0, 3)) {
    ctx.strokeText(line, x, y);
    ctx.fillText(line, x, y);
    y += w * 0.08;
  }
  if (req.subtitle) {
    ctx.font = `700 ${Math.round(w * 0.032)}px Inter, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeText(req.subtitle.toUpperCase(), x, y);
    ctx.fillStyle = c3;
    ctx.fillText(req.subtitle.toUpperCase(), x, y);
    y += w * 0.05;
  }
  if (req.highlight) {
    ctx.font = `900 ${Math.round(w * 0.06)}px Sora, sans-serif`;
    const tw = ctx.measureText(req.highlight).width;
    ctx.fillStyle = "#facc15";
    ctx.fillRect(x, y - w * 0.05, tw + 24, w * 0.07);
    ctx.fillStyle = "#111";
    ctx.fillText(req.highlight, x + 12, y + 4);
  }
  ctx.fillStyle = "rgba(255,255,255,.6)";
  ctx.font = `600 10px Inter, sans-serif`;
  ctx.fillText("PRÉVIA DE DEMONSTRAÇÃO · SEM IA", 12, h - 10);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export async function renderMockPhoto(req: PhotoRequest, styleName?: string): Promise<string> {
  const size: Record<string, [number, number]> = { "4:5": [432, 540], "1:1": [480, 480], "9:16": [360, 640] };
  const [w, h] = size[req.aspect] ?? [432, 540];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const filters = ["none", "contrast(1.15) saturate(1.1)", "sepia(.25) contrast(1.1)", "brightness(1.08)", "contrast(1.2) saturate(.9)"];
  const bw = /preto e branco/i.test(req.lighting);
  const img = await loadImage(`data:${req.people[0].mime};base64,${req.people[0].data}`);
  ctx.filter = bw ? "grayscale(1) contrast(1.2)" : filters[req.variation % filters.length];
  // Pequenos cortes diferentes para simular variações de pose/enquadramento
  const zoom = 1 + (req.variation % 3) * 0.08;
  drawCover(ctx, img, -(w * (zoom - 1)) / 2, -(h * (zoom - 1)) / 2, w * zoom, h * zoom);
  ctx.filter = "none";
  const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75);
  vignette.addColorStop(0, "transparent");
  vignette.addColorStop(1, "rgba(0,0,0,.55)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,.75)";
  ctx.font = `600 11px Inter, sans-serif`;
  ctx.fillText(`PRÉVIA DE DEMONSTRAÇÃO · ${styleName ?? "Estilo livre"}`, 12, h - 12);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function mockDna(): ThumbDna {
  return {
    resumo: "Rosto em close com expressão de choque e um título curto em letras grossas",
    layout: "Pessoa à direita ocupando metade da capa, texto grande à esquerda",
    cores: ["#e11d48", "#111827", "#facc15"],
    tipografia: "Letras pretas grossas com contorno branco e sombra forte",
    emocao: "Surpresa e curiosidade",
    elementos: ["Seta vermelha apontando para o rosto", "Fundo desfocado com brilho"],
  };
}

export function mockCopies(audience: string, count: number): CopyVariation[] {
  const theme = audience.split(/[,.;]/)[0].trim().slice(0, 40) || "seu público";
  const base: CopyVariation[] = [
    { headline: "Pare de perder tempo com o que não funciona", subheadline: `Pensado para ${theme.charAt(0).toLowerCase()}${theme.slice(1)}.`, angle: "Dor", master: "Dan Kennedy" },
    { headline: "O detalhe que ninguém te contou", subheadline: "Um método simples que muda o jogo em poucas semanas.", angle: "Curiosidade", master: "Gary Halbert" },
    { headline: "Menos esforço. Mais resultado.", subheadline: "Feito para quem não tem tempo a perder.", angle: "Desejo", master: "Dan Kennedy" },
    { headline: "Você não precisa de mais um curso", subheadline: "Precisa de um plano que caiba na sua rotina.", angle: "Contraintuitivo", master: "Eugene Schwartz" },
    { headline: "Comece hoje, sem complicação", subheadline: "Passo a passo claro do primeiro dia ao resultado.", angle: "Facilidade", master: "Alex Hormozi" },
    { headline: "A escolha de quem já cansou de tentar", subheadline: "Simples, direto e testado por quem está onde você está.", angle: "Identificação", master: "Donny Deutsch" },
  ];
  return Array.from({ length: count }, (_, i) => base[i % base.length]);
}

// Robô de Copy no modo demonstração: textos de exemplo montados a partir do briefing
export function mockAngles(brief: CopyBrief, round: number): CopyAngle[] {
  const avatar = brief.avatar.split(/[,.;]/)[0].trim() || "seu público";
  const all: CopyAngle[] = [
    { title: "A vergonha que ninguém admite", tags: ["Recomendado", "Diagnóstico"], description: `Mostra a cena exata em que ${avatar} sente a dor e revela que o problema não é falta de esforço.`, tension: brief.pain, promise: brief.promise, avoid: "Culpar o leitor ou expor características pessoais." },
    { title: "O erro que parece certo", tags: ["Contraintuitivo"], description: "Quebra a crença de que fazer mais do mesmo vai resolver.", tension: "Tudo o que já tentou parecia lógico e não funcionou.", promise: `Um caminho diferente para ${brief.promise.toLowerCase()}.`, avoid: "Atacar concorrentes pelo nome." },
    { title: "Direto ao resultado", tags: ["Direto"], description: "Vai direto para a promessa e para o mecanismo, sem rodeios.", tension: "Cada semana sem resolver custa caro.", promise: brief.promise, avoid: "Prometer prazo ou resultado garantido." },
    { title: "Aula antes da oferta", tags: ["Pedagógico"], description: "Ensina algo útil e só depois apresenta o produto como próximo passo.", tension: "Falta de clareza sobre o que realmente funciona.", promise: "Entender o porquê antes de comprar.", avoid: "Aula longa demais sem CTA." },
    { title: "E se você estiver olhando para o lado errado?", tags: ["Provocativo"], description: "Provoca o leitor a questionar onde está colocando energia.", tension: "A sensação de estar sempre começando de novo.", promise: brief.promise, avoid: "Tom arrogante." },
    { title: "A história de quem já esteve aí", tags: ["Emocional"], description: "Usa a jornada do especialista como ponte para a descoberta.", tension: brief.pain, promise: brief.promise, avoid: "Inventar números ou depoimentos." },
  ];
  const start = (round * 4) % all.length;
  return Array.from({ length: 4 }, (_, i) => ({ ...all[(start + i) % all.length], recommended: i === 0 }))
    .map((a, i) => ({ ...a, tags: i === 0 ? ["Recomendado", ...a.tags.filter((t) => t !== "Recomendado")] : a.tags.filter((t) => t !== "Recomendado") }));
}

export function mockCopyResult(brief: CopyBrief, angle: CopyAngle, copywriter: string, typeLabel: string, feedback?: string): CopyResult {
  const intro = feedback ? `(Versão ajustada: ${feedback})\n\n` : "";
  const main = `${intro}${angle.title.toUpperCase()}

${brief.avatar.split(/[,.;]/)[0]}, se ${brief.pain.toLowerCase()} ainda faz parte da sua rotina, isto é para você.

O PROBLEMA
Não é falta de vontade. É que ninguém te mostrou o caminho certo — e cada tentativa frustrada deixa a próxima mais difícil.

A VIRADA
Com ${brief.product}, você tem um passo a passo pensado para ${brief.promise.toLowerCase()}, sem depender de sorte.

**Clique no botão e comece hoje.** [LINK]

(Prévia de demonstração no estilo de ${copywriter} — ${typeLabel}. Conecte o Supabase para gerar a copy real.)`;
  const hooks = ["pergunta", "cena do dia a dia", "número específico", "contraintuitivo", "história curta"];
  const count = brief.type === "anuncio" ? 5 : 2;
  return {
    title: angle.title,
    main,
    variations: Array.from({ length: count }, (_, i) => ({
      label: `Variação ${String.fromCharCode(65 + i)} — gancho de ${hooks[i % hooks.length]}`,
      text: `Gancho ${i + 1}: e se o motivo de ${brief.pain.toLowerCase()} não fosse o que você pensa?\n\nConheça ${brief.product}. [LINK]`,
    })),
    checklist: [
      { item: "Gancho com tensão específica", ok: true, note: "Abre com a dor do avatar." },
      { item: "Mensagem clara (uma ideia central)", ok: true, note: "" },
      { item: "Sem prova inventada", ok: true, note: "Nenhum número ou depoimento criado." },
      { item: "Urgência calibrada", ok: true, note: "CTA para agir hoje, sem prazo falso." },
    ],
    headlines: [
      { headline: angle.title, subheadline: `Feito para quem quer ${brief.promise.toLowerCase()}.` },
      { headline: "Pare de tentar do jeito difícil", subheadline: `${brief.product}: o próximo passo.` },
      { headline: "O detalhe que muda tudo", subheadline: "Simples, direto e sem enrolação." },
    ],
  };
}

// Carrosséis no modo demonstração: roteiro de exemplo montado a partir do tema
export function mockCarouselScript(topic: string, count: number, cta: string): CarouselScript {
  const t = topic.trim() || "seu tema";
  const n = Math.min(Math.max(count, 3), 12);
  return {
    title: t.slice(0, 60),
    caption: `${t}: salve este carrossel para não esquecer.\n\n(Prévia de demonstração — conecte o Supabase para a IA escrever de verdade.)\n\n#conteudo #dicas #marketing`,
    slides: Array.from({ length: n }, (_, i) => {
      if (i === 0) return { role: "capa" as const, title: `O que ninguém te conta sobre ${t}`, body: "Passe para o lado →", alt: "" };
      if (i === n - 1) return { role: "cta" as const, title: cta || "Comente QUERO", body: "e receba o material completo no direct", alt: "" };
      return { role: "conteudo" as const, title: `Ponto ${i}: o detalhe que muda tudo`, body: "Explicação curta e direta, pensada para ler no celular em poucos segundos.", alt: `O erro ${i} mais comum` };
    }),
  };
}

export async function renderMockImage(prompt: string, aspect: string): Promise<string> {
  const size: Record<string, [number, number]> = { "1:1": [540, 540], "4:5": [540, 675], "9:16": [405, 720], "16:9": [720, 405] };
  const [w, h] = size[aspect] ?? [540, 675];
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const [c1, c2] = PALETTES[prompt.length % PALETTES.length];
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "rgba(255,255,255,.12)";
  ctx.beginPath();
  ctx.arc(w * 0.7, h * 0.35, w * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.8)";
  ctx.font = "600 14px Inter, sans-serif";
  ctx.fillText(`IMAGEM DE DEMONSTRAÇÃO · ${prompt.slice(0, 40)}`, 16, h - 18);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function mockAssistantReply(text: string) {
  return `No modo demonstração eu não uso IA de verdade, mas aqui vai uma ideia para "${text.slice(0, 80)}":\n\n1. Comece pela dor mais específica do seu público.\n2. Mostre por que as tentativas anteriores falharam.\n3. Feche com um CTA único.\n\nPara uma copy completa, use o Robô de Copy no menu Copies.`;
}

// Pôsteres dos modelos de exemplo do modo demonstração
export function demoTemplatePoster(name: string, idx: number) {
  const [c1, c2, c3] = PALETTES[idx % PALETTES.length];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='500' viewBox='0 0 400 500'>
<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${c1}'/><stop offset='1' stop-color='${c2}'/></linearGradient></defs>
<rect width='400' height='500' fill='url(#g)'/>
<circle cx='280' cy='340' r='120' fill='${c3}' opacity='.35'/>
<rect x='170' y='230' width='170' height='270' rx='80' fill='#000' opacity='.25'/>
<text x='32' y='80' font-family='Arial Black, Arial' font-weight='900' font-size='38' fill='#fff'>${name.toUpperCase()}</text>
<text x='32' y='118' font-family='Arial' font-size='16' fill='${c3}'>Modelo de exemplo</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
