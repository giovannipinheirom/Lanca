// Motor do editor: carrega mídias, desenha um quadro no canvas, mantém vídeos e músicas no tempo certo e exporta.
// A exportação grava o próprio canvas (captureStream) com o áudio misturado no WebAudio, em tempo real.
import {
  ASPECTS, FILTERS, exportSize, fitRect, locate, projectLen, uid,
  type AudioItem, type Media, type MediaKind, type Project, type TextItem,
} from "./model";

// ---------- Carregar mídia ----------

function kindOf(file: File): MediaKind | null {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  return null;
}

/** Lê duração, tamanho e um quadro de miniatura de uma mídia (arquivo local ou URL). */
export async function loadMedia(src: { url: string; name: string; kind: MediaKind }): Promise<Media> {
  const { url, name, kind } = src;
  if (kind === "image") {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    await img.decode();
    return { id: uid(), kind, name, url, duration: 0, width: img.naturalWidth, height: img.naturalHeight, thumb: url };
  }
  const el = document.createElement(kind === "video" ? "video" : "audio");
  el.crossOrigin = "anonymous";
  el.preload = "auto";
  el.muted = true;
  el.src = url;
  await new Promise<void>((ok, fail) => {
    el.onloadedmetadata = () => ok();
    el.onerror = () => fail(new Error(`Não foi possível abrir ${name}`));
  });
  const media: Media = { id: uid(), kind, name, url, duration: Number.isFinite(el.duration) ? el.duration : 0, width: 0, height: 0 };
  if (el instanceof HTMLVideoElement) {
    media.width = el.videoWidth;
    media.height = el.videoHeight;
    try {
      el.currentTime = Math.min(0.5, media.duration / 3);
      await new Promise<void>((ok) => { el.onseeked = () => ok(); setTimeout(ok, 1500); });
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = Math.round((160 * el.videoHeight) / Math.max(1, el.videoWidth)) || 90;
      c.getContext("2d")!.drawImage(el, 0, 0, c.width, c.height);
      media.thumb = c.toDataURL("image/jpeg", 0.7);
    } catch { /* sem miniatura: a linha do tempo mostra só o nome */ }
  }
  el.removeAttribute("src");
  el.load();
  return media;
}

export async function loadFiles(files: FileList | File[]): Promise<{ media: Media[]; skipped: string[] }> {
  const media: Media[] = [];
  const skipped: string[] = [];
  for (const f of Array.from(files)) {
    const kind = kindOf(f);
    if (!kind) { skipped.push(f.name); continue; }
    try { media.push(await loadMedia({ url: URL.createObjectURL(f), name: f.name, kind })); } catch { skipped.push(f.name); }
  }
  return { media, skipped };
}

// ---------- Fontes (elementos <video>/<audio>/<img> de cada mídia) ----------

export type Source = HTMLVideoElement | HTMLImageElement | HTMLAudioElement;

export function makeSources(media: Media[], existing?: Map<string, Source>) {
  const map = new Map<string, Source>(existing);
  for (const m of media) {
    if (map.has(m.id)) continue;
    let el: Source;
    if (m.kind === "image") { el = new Image(); el.crossOrigin = "anonymous"; el.src = m.url; }
    else {
      el = document.createElement(m.kind === "video" ? "video" : "audio");
      el.crossOrigin = "anonymous";
      el.preload = "auto";
      el.src = m.url;
      if (el instanceof HTMLVideoElement) el.playsInline = true;
    }
    map.set(m.id, el);
  }
  return map;
}

const isMediaEl = (el: Source | undefined): el is HTMLVideoElement | HTMLAudioElement => !!el && !(el instanceof HTMLImageElement);

function fadeGain(a: AudioItem, local: number) {
  if (!a.fade) return 1;
  const len = a.out - a.in;
  return Math.min(1, local / 0.6, (len - local) / 0.8);
}

/**
 * Deixa cada vídeo e música no ponto certo para o instante t. Tocando, só corrige quem escorregou mais de 0,25 s;
 * parado, posiciona tudo (o canvas redesenha quando o vídeo termina de buscar o quadro).
 */
export function syncSources(p: Project, sources: Map<string, Source>, t: number, playing: boolean, gains?: Map<string, GainNode>) {
  const at = locate(p, t);
  const activeVideo = at ? at.clip.mediaId : null;
  const activeAudio = new Map<string, { item: AudioItem; local: number }>();
  for (const a of p.audio) {
    const local = t - a.start;
    if (local >= 0 && local < a.out - a.in) activeAudio.set(a.mediaId, { item: a, local });
  }
  for (const [id, el] of sources) {
    if (!isMediaEl(el)) continue;
    let want: number | null = null;
    let rate = 1;
    let vol = 0;
    if (id === activeVideo && at) { want = at.mediaTime; rate = at.clip.speed; vol = at.clip.volume; }
    const au = activeAudio.get(id);
    if (au) { want = au.item.in + au.local; rate = 1; vol = au.item.volume * fadeGain(au.item, au.local); }
    if (want === null) { if (!el.paused) el.pause(); continue; }
    const g = gains?.get(id);
    if (g) g.gain.value = vol; else el.volume = Math.max(0, Math.min(1, vol));
    if (el.playbackRate !== rate) el.playbackRate = rate;
    if (playing) {
      if (Math.abs(el.currentTime - want) > 0.25) el.currentTime = want;
      if (el.paused) el.play().catch(() => {});
    } else {
      if (!el.paused) el.pause();
      if (Math.abs(el.currentTime - want) > 0.04) el.currentTime = want;
    }
  }
}

export function pauseAll(sources: Map<string, Source>) {
  for (const el of sources.values()) if (isMediaEl(el) && !el.paused) el.pause();
}

// ---------- Desenho ----------

export interface TextBox { id: string; x: number; y: number; w: number; h: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);

function fonts() {
  const css = typeof document !== "undefined" ? getComputedStyle(document.documentElement) : null;
  const display = css?.getPropertyValue("--font-display").trim() || "system-ui, sans-serif";
  const sans = css?.getPropertyValue("--font-sans").trim() || "system-ui, sans-serif";
  return { display, sans };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > maxW && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2));
}

function drawText(ctx: CanvasRenderingContext2D, item: TextItem, t: number, W: number, H: number, f: ReturnType<typeof fonts>): TextBox | null {
  const local = t - item.start;
  if (local < 0 || local > item.duration) return null;
  const inP = easeOut(local / 0.45);
  const outP = clamp01((item.duration - local) / 0.3);
  let alpha = Math.min(item.anim === "digita" ? 1 : inP, outP);
  let scale = 1;
  let dy = 0;
  if (item.anim === "pop") scale = 0.7 + 0.3 * inP + Math.sin(Math.PI * clamp01(local / 0.45)) * 0.08;
  if (item.anim === "sobe") dy = (1 - inP) * H * 0.04;
  if (item.anim === "fade") alpha = Math.min(inP, outP);
  const shown = item.anim === "digita" ? item.text.slice(0, Math.ceil(item.text.length * clamp01(local / Math.min(1.2, item.duration * 0.6)))) : item.text;

  const size = item.size * W;
  const upper = item.style === "destaque" || item.style === "cta";
  const weight = item.style === "legenda" ? 600 : 800;
  ctx.save();
  ctx.font = `${weight} ${size}px ${item.style === "legenda" ? f.sans : f.display}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const full = upper ? item.text.toUpperCase() : item.text;
  const lines = wrap(ctx, full, W * 0.82);
  const shownLines = wrap(ctx, upper ? shown.toUpperCase() : shown, W * 0.82);
  const lh = size * 1.15;
  const blockW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + (item.style === "titulo" ? 0 : size * 1.1);
  const blockH = lines.length * lh + (item.style === "titulo" ? 0 : size * 0.7);
  const cx = item.x * W;
  const cy = item.y * H + dy;
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (item.style === "legenda") { ctx.fillStyle = "rgba(14,14,12,0.86)"; roundRect(ctx, -blockW / 2, -blockH / 2, blockW, blockH, size * 0.5); ctx.fill(); }
  if (item.style === "destaque") { ctx.fillStyle = "#f8f7f3"; roundRect(ctx, -blockW / 2, -blockH / 2, blockW, blockH, size * 0.25); ctx.fill(); }
  if (item.style === "cta") { ctx.fillStyle = "#f8f7f3"; roundRect(ctx, -blockW / 2, -blockH / 2, blockW, blockH, blockH / 2); ctx.fill(); }

  shownLines.forEach((l, i) => {
    const y = (i - (lines.length - 1) / 2) * lh;
    if (item.style === "titulo") {
      ctx.lineJoin = "round";
      ctx.lineWidth = size * 0.16;
      ctx.strokeStyle = "rgba(14,14,12,0.95)";
      ctx.strokeText(l, 0, y);
      ctx.fillStyle = "#ffffff";
    } else ctx.fillStyle = item.style === "legenda" ? "#ffffff" : "#0e0e0c";
    ctx.fillText(l, 0, y);
  });
  ctx.restore();
  return { id: item.id, x: cx - blockW / 2, y: cy - blockH / 2, w: blockW, h: blockH };
}

/** Desenha o quadro do instante t. Devolve as caixas dos textos (para clicar e arrastar no preview). */
export function drawFrame(ctx: CanvasRenderingContext2D, p: Project, media: Map<string, Media>, sources: Map<string, Source>, t: number): TextBox[] {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  ctx.save();
  ctx.fillStyle = "#0e0e0c";
  ctx.fillRect(0, 0, W, H);
  const at = locate(p, t);
  if (at) {
    const m = media.get(at.clip.mediaId);
    const el = sources.get(at.clip.mediaId);
    if (m && el && !(el instanceof HTMLAudioElement)) {
      const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
      const h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
      if (w && h) {
        let zoom = at.clip.zoom;
        let alpha = 1;
        if (at.clip.enter === "fade") alpha = easeOut(at.local / 0.5);
        if (at.clip.enter === "zoom") zoom *= 1 + 0.18 * (1 - easeOut(at.local / 0.8));
        // Imagem parada ganha um leve zoom contínuo (efeito Ken Burns), para não parecer foto estática
        if (el instanceof HTMLImageElement) zoom *= 1 + 0.06 * (at.local / Math.max(0.5, at.clip.out - at.clip.in));
        const r = fitRect(w, h, W, H, at.clip.fit, zoom);
        ctx.globalAlpha = alpha;
        ctx.filter = FILTERS[at.clip.filter].css;
        try { ctx.drawImage(el, r.x, r.y, r.w, r.h); } catch { /* quadro ainda não carregou */ }
        ctx.filter = "none";
        ctx.globalAlpha = 1;
      }
    }
  }
  const f = fonts();
  const boxes: TextBox[] = [];
  for (const item of p.texts) {
    const b = drawText(ctx, item, t, W, H, f);
    if (b) boxes.push(b);
  }
  ctx.restore();
  return boxes;
}

// ---------- Exportar ----------

export function pickMime() {
  const opts = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return opts.find((m) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(m)) ?? "";
}

async function ready(el: Source) {
  if (el instanceof HTMLImageElement) { if (!el.complete) await el.decode().catch(() => {}); return; }
  if (el.readyState >= 3) return;
  await new Promise<void>((ok) => { el.oncanplay = () => ok(); setTimeout(ok, 4000); });
}

/**
 * Exporta o projeto em tempo real: toca a linha do tempo num canvas fora da tela e grava canvas + áudio.
 * Precisa da aba aberta e visível até o fim (o navegador desacelera abas escondidas).
 */
export async function exportProject(p: Project, mediaList: Media[], onProgress: (f: number) => void, signal: AbortSignal): Promise<{ blob: Blob; ext: string }> {
  const total = projectLen(p);
  if (total <= 0) throw new Error("A linha do tempo está vazia.");
  const mime = pickMime();
  if (!mime) throw new Error("Este navegador não grava vídeo. Use o Chrome, o Edge ou o Safari atualizados.");
  const { w, h } = exportSize(p.aspect);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const media = new Map(mediaList.map((m) => [m.id, m]));
  const used = new Set([...p.clips.map((c) => c.mediaId), ...p.audio.map((a) => a.mediaId)]);
  const sources = makeSources(mediaList.filter((m) => used.has(m.id)));

  const ac = new AudioContext();
  const dest = ac.createMediaStreamDestination();
  const gains = new Map<string, GainNode>();
  for (const [id, el] of sources) {
    if (el instanceof HTMLImageElement) continue;
    const g = ac.createGain();
    ac.createMediaElementSource(el).connect(g).connect(dest);
    gains.set(id, g);
  }
  await Promise.all([...sources.values()].map(ready));

  const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<void>((ok) => { rec.onstop = () => ok(); });

  syncSources(p, sources, 0, false, gains);
  drawFrame(ctx, p, media, sources, 0);
  await new Promise((r) => setTimeout(r, 120));
  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((ok) => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      if (signal.aborted || t >= total) { ok(); return; }
      syncSources(p, sources, t, true, gains);
      drawFrame(ctx, p, media, sources, t);
      onProgress(t / total);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  drawFrame(ctx, p, media, sources, total);
  await new Promise((r) => setTimeout(r, 150));
  rec.stop();
  await done;
  pauseAll(sources);
  for (const el of sources.values()) if (!(el instanceof HTMLImageElement)) { el.removeAttribute("src"); el.load(); }
  stream.getTracks().forEach((tr) => tr.stop());
  await ac.close();
  if (signal.aborted) throw new DOMException("Exportação cancelada", "AbortError");
  onProgress(1);
  return { blob: new Blob(chunks, { type: mime.split(";")[0] }), ext: mime.startsWith("video/mp4") ? "mp4" : "webm" };
}

export const aspectRatio = (p: Project) => ASPECTS[p.aspect].w / ASPECTS[p.aspect].h;
