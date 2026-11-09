// Editor de vídeo (ferramenta "editor"): modelo da linha do tempo. Funções puras, testadas em model.test.ts.
// Tudo roda no navegador; nada aqui conversa com o servidor.

export type Aspect = "9:16" | "4:5" | "1:1" | "16:9";

export const ASPECTS: Record<Aspect, { w: number; h: number; label: string }> = {
  "9:16": { w: 1080, h: 1920, label: "Reels e Stories" },
  "4:5": { w: 1080, h: 1350, label: "Feed" },
  "1:1": { w: 1080, h: 1080, label: "Quadrado" },
  "16:9": { w: 1920, h: 1080, label: "YouTube" },
};

export type MediaKind = "video" | "image" | "audio";

export interface Media {
  id: string;
  kind: MediaKind;
  name: string;
  url: string;
  duration: number; // segundos (imagem: 0, sem limite)
  width: number;
  height: number;
  thumb?: string; // primeiro quadro em data URL, para a linha do tempo
}

export type Filter = "none" | "pb" | "vivido" | "contraste" | "quente" | "frio";
export type Enter = "corte" | "fade" | "zoom";
export type Fit = "cover" | "contain";

/** Um trecho na faixa de vídeo. Os trechos ficam em sequência, sem buracos. */
export interface Clip {
  id: string;
  mediaId: string;
  in: number; // início dentro do arquivo (s)
  out: number; // fim dentro do arquivo (s)
  speed: number; // 0,5 a 2
  volume: number; // 0 a 1
  fit: Fit;
  zoom: number; // 1 a 2
  filter: Filter;
  enter: Enter;
}

export type TextStyle = "titulo" | "legenda" | "destaque" | "cta";
export type TextAnim = "fade" | "pop" | "sobe" | "digita";

export interface TextItem {
  id: string;
  start: number;
  duration: number;
  text: string;
  style: TextStyle;
  x: number; // centro, 0 a 1
  y: number;
  size: number; // fração da largura do vídeo
  anim: TextAnim;
}

export interface AudioItem {
  id: string;
  mediaId: string;
  start: number; // onde começa na linha do tempo
  in: number;
  out: number;
  volume: number;
  fade: boolean; // entra e sai suave
}

export interface Project {
  aspect: Aspect;
  clips: Clip[];
  texts: TextItem[];
  audio: AudioItem[];
}

export const EMPTY_PROJECT: Project = { aspect: "9:16", clips: [], texts: [], audio: [] };
export const IMAGE_DEFAULT = 3; // segundos de uma imagem colocada na linha do tempo
export const IMAGE_MAX = 60;
export const MIN_LEN = 0.2; // trecho mínimo, em segundos de linha do tempo

export const TEXT_DEFAULTS: Record<TextStyle, { label: string; y: number; size: number; anim: TextAnim; sample: string }> = {
  titulo: { label: "Título", y: 0.22, size: 0.085, anim: "pop", sample: "Seu título aqui" },
  legenda: { label: "Legenda", y: 0.78, size: 0.05, anim: "fade", sample: "Escreva a legenda" },
  destaque: { label: "Destaque", y: 0.5, size: 0.07, anim: "sobe", sample: "OFERTA DE HOJE" },
  cta: { label: "Chamada", y: 0.86, size: 0.055, anim: "pop", sample: "Toque em saiba mais" },
};

const r3 = (v: number) => Math.round(v * 1000) / 1000;
export const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

/** Duração de um trecho na linha do tempo (o arquivo anda mais rápido ou mais devagar com a velocidade). */
export const clipLen = (c: Clip) => (c.out - c.in) / c.speed;

/** Onde cada trecho começa na linha do tempo. */
export function clipStarts(p: Project) {
  const out: number[] = [];
  let acc = 0;
  for (const c of p.clips) { out.push(acc); acc += clipLen(c); }
  return out;
}

export const videoLen = (p: Project) => p.clips.reduce((s, c) => s + clipLen(c), 0);

/** Duração total: o maior fim entre vídeo, textos e áudio. */
export function projectLen(p: Project) {
  return Math.max(
    videoLen(p),
    ...p.texts.map((t) => t.start + t.duration),
    ...p.audio.map((a) => a.start + (a.out - a.in)),
    0,
  );
}

/** Trecho que está tocando no instante t, com o tempo correspondente dentro do arquivo. */
export function locate(p: Project, t: number) {
  let acc = 0;
  for (let i = 0; i < p.clips.length; i++) {
    const c = p.clips[i];
    const len = clipLen(c);
    if (t < acc + len || (i === p.clips.length - 1 && t <= acc + len + 1e-6)) {
      const local = Math.max(0, Math.min(len, t - acc));
      return { clip: c, index: i, start: acc, local, mediaTime: r3(c.in + local * c.speed) };
    }
    acc += len;
  }
  return null;
}

/** Coloca uma mídia no fim da faixa de vídeo. */
export function appendClip(p: Project, m: Media): Project {
  const out = m.kind === "image" ? IMAGE_DEFAULT : m.duration;
  const clip: Clip = { id: uid(), mediaId: m.id, in: 0, out, speed: 1, volume: 1, fit: "cover", zoom: 1, filter: "none", enter: "corte" };
  return { ...p, clips: [...p.clips, clip] };
}

/** Coloca um áudio na faixa de áudio, a partir de `start`. */
export function addAudio(p: Project, m: Media, start = 0): Project {
  const item: AudioItem = { id: uid(), mediaId: m.id, start, in: 0, out: m.duration, volume: 0.8, fade: true };
  return { ...p, audio: [...p.audio, item] };
}

export function addText(p: Project, style: TextStyle, start: number): Project {
  const d = TEXT_DEFAULTS[style];
  const item: TextItem = { id: uid(), start: r3(start), duration: 3, text: d.sample, style, x: 0.5, y: d.y, size: d.size, anim: d.anim };
  return { ...p, texts: [...p.texts, item] };
}

/** Divide o que estiver selecionado (ou o trecho de vídeo sob o cursor) no instante t. */
export function splitAt(p: Project, t: number, selectedId?: string | null): Project {
  const text = p.texts.find((x) => x.id === selectedId);
  if (text) {
    const cut = t - text.start;
    if (cut < MIN_LEN || text.duration - cut < MIN_LEN) return p;
    const a = { ...text, duration: r3(cut) };
    const b = { ...text, id: uid(), start: r3(t), duration: r3(text.duration - cut) };
    return { ...p, texts: p.texts.flatMap((x) => (x.id === text.id ? [a, b] : [x])) };
  }
  const au = p.audio.find((x) => x.id === selectedId);
  if (au) {
    const cut = t - au.start;
    if (cut < MIN_LEN || au.out - au.in - cut < MIN_LEN) return p;
    const a = { ...au, out: r3(au.in + cut) };
    const b = { ...au, id: uid(), start: r3(t), in: r3(au.in + cut) };
    return { ...p, audio: p.audio.flatMap((x) => (x.id === au.id ? [a, b] : [x])) };
  }
  const at = locate(p, t);
  if (!at || at.local < MIN_LEN || clipLen(at.clip) - at.local < MIN_LEN) return p;
  const a = { ...at.clip, out: at.mediaTime };
  const b = { ...at.clip, id: uid(), in: at.mediaTime, enter: "corte" as Enter };
  const clips = [...p.clips];
  clips.splice(at.index, 1, a, b);
  return { ...p, clips };
}

export function removeItem(p: Project, id: string): Project {
  return { ...p, clips: p.clips.filter((c) => c.id !== id), texts: p.texts.filter((t) => t.id !== id), audio: p.audio.filter((a) => a.id !== id) };
}

/**
 * Apara um trecho de vídeo pela borda. `delta` em segundos de linha do tempo (positivo = para a direita).
 * Não passa do começo nem do fim do arquivo (imagem: até IMAGE_MAX) e nunca fica menor que MIN_LEN.
 */
export function trimClip(p: Project, id: string, side: "start" | "end", delta: number, mediaLen: number): Project {
  const max = mediaLen > 0 ? mediaLen : IMAGE_MAX;
  return {
    ...p,
    clips: p.clips.map((c) => {
      if (c.id !== id) return c;
      const d = delta * c.speed;
      if (side === "start") return { ...c, in: r3(Math.min(c.out - MIN_LEN * c.speed, Math.max(0, c.in + d))) };
      return { ...c, out: r3(Math.max(c.in + MIN_LEN * c.speed, Math.min(max, c.out + d))) };
    }),
  };
}

/** Move um trecho de vídeo para outra posição da sequência. */
export function moveClip(p: Project, id: string, toIndex: number): Project {
  const from = p.clips.findIndex((c) => c.id === id);
  if (from < 0) return p;
  const clips = [...p.clips];
  const [c] = clips.splice(from, 1);
  clips.splice(Math.max(0, Math.min(clips.length, toIndex)), 0, c);
  return { ...p, clips };
}

/** Índice de destino ao soltar um trecho arrastado: o centro dele passa do centro do vizinho. */
export function dropIndex(p: Project, id: string, centerTime: number) {
  const others = p.clips.filter((c) => c.id !== id);
  let acc = 0;
  for (let i = 0; i < others.length; i++) {
    const len = clipLen(others[i]);
    if (centerTime < acc + len / 2) return i;
    acc += len;
  }
  return others.length;
}

/** Move um texto ou áudio no tempo (nunca antes do zero). */
export function moveTimed(p: Project, id: string, start: number): Project {
  const s = r3(Math.max(0, start));
  return { ...p, texts: p.texts.map((t) => (t.id === id ? { ...t, start: s } : t)), audio: p.audio.map((a) => (a.id === id ? { ...a, start: s } : a)) };
}

/** Estica ou encolhe um texto pela borda. */
export function trimText(p: Project, id: string, side: "start" | "end", delta: number): Project {
  return {
    ...p,
    texts: p.texts.map((t) => {
      if (t.id !== id) return t;
      if (side === "end") return { ...t, duration: r3(Math.max(MIN_LEN, t.duration + delta)) };
      const start = Math.max(0, Math.min(t.start + t.duration - MIN_LEN, t.start + delta));
      return { ...t, start: r3(start), duration: r3(t.duration - (start - t.start)) };
    }),
  };
}

/** Apara um áudio pela borda, dentro do arquivo. */
export function trimAudio(p: Project, id: string, side: "start" | "end", delta: number, mediaLen: number): Project {
  return {
    ...p,
    audio: p.audio.map((a) => {
      if (a.id !== id) return a;
      if (side === "end") return { ...a, out: r3(Math.max(a.in + MIN_LEN, Math.min(mediaLen, a.out + delta))) };
      const d = Math.max(-a.in, Math.min(a.out - a.in - MIN_LEN, delta));
      const d2 = Math.max(d, -a.start);
      return { ...a, in: r3(a.in + d2), start: r3(a.start + d2) };
    }),
  };
}

/** Gruda um instante no ponto mais próximo (início, fim de trecho, cursor) se estiver perto. */
export function snap(t: number, points: number[], tolerance: number) {
  let best = t;
  let dist = tolerance;
  for (const pt of points) {
    const d = Math.abs(pt - t);
    if (d < dist) { dist = d; best = pt; }
  }
  return best;
}

/** Pontos de encaixe: começo, fim de cada trecho, de cada texto e de cada áudio. */
export function snapPoints(p: Project, exceptId?: string) {
  const pts = [0, ...clipStarts(p), videoLen(p)];
  for (const t of p.texts) if (t.id !== exceptId) pts.push(t.start, t.start + t.duration);
  for (const a of p.audio) if (a.id !== exceptId) pts.push(a.start, a.start + a.out - a.in);
  return pts;
}

/** 0:05,2 */
export function fmtTime(t: number) {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest.toFixed(1).padStart(4, "0").replace(".", ",")}`;
}

/** Tamanho de exportação: lado maior em 1280 px (bom para anúncio e leve para gravar no navegador). */
export function exportSize(aspect: Aspect, maxSide = 1280) {
  const { w, h } = ASPECTS[aspect];
  const k = maxSide / Math.max(w, h);
  const even = (v: number) => Math.round((v * k) / 2) * 2;
  return { w: even(w), h: even(h) };
}

/** Retângulo para desenhar uma mídia de w×h numa tela de W×H (preencher ou caber), com zoom no centro. */
export function fitRect(w: number, h: number, W: number, H: number, fit: Fit, zoom = 1) {
  const k = (fit === "cover" ? Math.max(W / w, H / h) : Math.min(W / w, H / h)) * zoom;
  const dw = w * k;
  const dh = h * k;
  return { x: (W - dw) / 2, y: (H - dh) / 2, w: dw, h: dh };
}

export const FILTERS: Record<Filter, { label: string; css: string }> = {
  none: { label: "Original", css: "none" },
  pb: { label: "P&B", css: "grayscale(1) contrast(1.1)" },
  vivido: { label: "Vívido", css: "saturate(1.45) contrast(1.05)" },
  contraste: { label: "Contraste", css: "contrast(1.3)" },
  quente: { label: "Quente", css: "sepia(0.25) saturate(1.2)" },
  frio: { label: "Frio", css: "hue-rotate(195deg) saturate(0.9) sepia(0.08)" },
};
