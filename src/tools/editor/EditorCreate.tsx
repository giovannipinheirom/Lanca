import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  Download, Film, ImagePlus, Library, Minus, Music, Pause, Play, Plus, Redo2, Scissors, SkipBack, Trash2, Type, Undo2, Upload, X,
} from "lucide-react";
import { backend } from "../../lib/backend";
import { cn, errorMessage } from "../../lib/utils";
import { Button, Spinner } from "../../components/ui";
import {
  addAudio, addText, appendClip, ASPECTS, clipLen, EMPTY_PROJECT, FILTERS, fmtTime, projectLen, removeItem, splitAt,
  TEXT_DEFAULTS, videoLen, type Aspect, type Clip, type Media, type Project, type TextItem, type TextStyle, type AudioItem,
} from "./model";
import { drawFrame, exportProject, loadFiles, loadMedia, makeSources, pauseAll, syncSources, type Source, type TextBox } from "./engine";
import { Timeline } from "./Timeline";

// Editor de vídeo (como um CapCut enxuto, para editar criativos). Roda inteiro no navegador: não gasta créditos e
// nenhum arquivo sai do computador até a exportação. Atalhos: espaço toca/pausa, S divide, Delete exclui,
// Ctrl+Z desfaz, Ctrl+Shift+Z refaz, setas andam um quadro (Shift: um segundo).

const PREVIEW_MAX = 960;

type History = { present: Project; past: Project[]; future: Project[] };

export default function EditorCreate() {
  const [hist, setHist] = useState<History>({ present: EMPTY_PROJECT, past: [], future: [] });
  const project = hist.present;
  const [media, setMedia] = useState<Media[]>([]);
  const mediaMap = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [pps, setPps] = useState(48);
  const [panel, setPanel] = useState<"midia" | "biblioteca" | "texto">("midia");
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [exporting, setExporting] = useState<{ progress: number; url?: string; name?: string; abort: AbortController } | null>(null);

  const canvas = useRef<HTMLCanvasElement>(null);
  const sources = useRef(new Map<string, Source>());
  const boxes = useRef<TextBox[]>([]);
  const tRef = useRef(0);
  const total = projectLen(project);

  // ---------- Histórico ----------
  const commit = useCallback((fn: (p: Project) => Project) => {
    setHist((h) => { const next = fn(h.present); return next === h.present ? h : { present: next, past: [...h.past.slice(-80), h.present], future: [] }; });
  }, []);
  const begin = useCallback(() => setHist((h) => ({ present: h.present, past: [...h.past.slice(-80), h.present], future: [] })), []);
  const live = useCallback((p: Project) => setHist((h) => ({ ...h, present: p })), []);
  const undo = useCallback(() => setHist((h) => (h.past.length ? { present: h.past[h.past.length - 1], past: h.past.slice(0, -1), future: [h.present, ...h.future] } : h)), []);
  const redo = useCallback(() => setHist((h) => (h.future.length ? { present: h.future[0], past: [...h.past, h.present], future: h.future.slice(1) } : h)), []);

  // ---------- Fontes e desenho ----------
  const draw = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    boxes.current = drawFrame(c.getContext("2d")!, hist.present, mediaMap, sources.current, tRef.current);
  }, [hist.present, mediaMap]);

  useEffect(() => {
    const before = sources.current;
    const next = makeSources(media, before);
    for (const [id, el] of next) {
      if (before.has(id)) continue;
      const redraw = () => { if (!playingRef.current) requestAnimationFrame(() => drawRef.current()); };
      el.addEventListener(el instanceof HTMLImageElement ? "load" : "seeked", redraw);
      el.addEventListener("loadeddata", redraw);
    }
    sources.current = next;
  }, [media]);

  const playingRef = useRef(false);
  const drawRef = useRef(draw);
  useEffect(() => { drawRef.current = draw; }, [draw]);
  useEffect(() => { playingRef.current = playing; }, [playing]);

  // Tamanho do canvas da prévia (resolução interna) segue o formato
  const size = useMemo(() => {
    const { w, h } = ASPECTS[project.aspect];
    const k = PREVIEW_MAX / Math.max(w, h);
    return { w: Math.round(w * k), h: Math.round(h * k) };
  }, [project.aspect]);

  // Parado: reposiciona as mídias e redesenha a cada mudança
  useEffect(() => {
    tRef.current = t;
    if (!playing) { syncSources(project, sources.current, t, false); draw(); }
  }, [t, playing, project, draw, size]);

  // Tocando: relógio próprio; vídeos e músicas seguem o relógio
  useEffect(() => {
    if (!playing) { pauseAll(sources.current); return; }
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let nt = tRef.current + dt;
      if (nt >= total) { nt = total; setPlaying(false); }
      tRef.current = nt;
      syncSources(hist.present, sources.current, nt, true);
      drawRef.current();
      setT(nt);
      if (nt < total) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, total, hist.present]);

  const togglePlay = useCallback(() => {
    if (total <= 0) return;
    if (!playing && tRef.current >= total - 0.05) { tRef.current = 0; setT(0); }
    setPlaying((v) => !v);
  }, [playing, total]);

  const seek = useCallback((nt: number) => { setPlaying(false); const v = Math.max(0, Math.min(total, nt)); tRef.current = v; setT(v); }, [total]);

  // ---------- Mídia ----------
  async function importFiles(files: FileList | File[]) {
    setImporting(true);
    try {
      const { media: added, skipped } = await loadFiles(files);
      if (skipped.length) toast.error(`Não deu para abrir: ${skipped.join(", ")}`);
      if (!added.length) return;
      setMedia((m) => [...m, ...added]);
      // Já coloca na linha do tempo: vídeo e imagem na faixa de vídeo, áudio na faixa de áudio
      commit((p) => added.reduce((acc, m) => (m.kind === "audio" ? addAudio(acc, m, 0) : appendClip(acc, m)), p));
    } finally {
      setImporting(false);
    }
  }

  function addMediaToTimeline(m: Media) {
    commit((p) => (m.kind === "audio" ? addAudio(p, m, tRef.current) : appendClip(p, m)));
  }

  async function importFromLibrary(url: string, name: string, kind: "video" | "image") {
    setImporting(true);
    try {
      const m = await loadMedia({ url, name, kind });
      setMedia((list) => [...list, m]);
      commit((p) => appendClip(p, m));
      toast.success("Adicionado à linha do tempo");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setImporting(false);
    }
  }

  // ---------- Edição ----------
  const split = useCallback(() => commit((p) => splitAt(p, tRef.current, selected)), [commit, selected]);
  const remove = useCallback(() => { if (selected) { commit((p) => removeItem(p, selected)); setSelected(null); } }, [commit, selected]);
  const patchClip = (id: string, patch: Partial<Clip>) => commit((p) => ({ ...p, clips: p.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  const patchText = (id: string, patch: Partial<TextItem>, record = true) => {
    const fn = (p: Project) => ({ ...p, texts: p.texts.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
    if (record) commit(fn); else live(fn(hist.present));
  };
  const patchAudio = (id: string, patch: Partial<AudioItem>) => commit((p) => ({ ...p, audio: p.audio.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));

  function newText(style: TextStyle) {
    let created: string | null = null;
    commit((p) => { const next = addText(p, style, Math.min(tRef.current, Math.max(0, total - 0.5))); created = next.texts[next.texts.length - 1].id; return next; });
    setTimeout(() => setSelected(created), 0);
  }

  // Arrastar texto direto na prévia
  function onCanvasDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * c.width;
    const y = ((e.clientY - r.top) / r.height) * c.height;
    const hit = [...boxes.current].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (!hit) { setSelected(null); return; }
    setSelected(hit.id);
    setPlaying(false);
    begin();
    const item = hist.present.texts.find((tx) => tx.id === hit.id)!;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const move = (ev: PointerEvent) => {
      const nx = Math.min(0.95, Math.max(0.05, item.x + (ev.clientX - x0) / r.width));
      const ny = Math.min(0.95, Math.max(0.05, item.y + (ev.clientY - y0) / r.height));
      setHist((h) => ({ ...h, present: { ...h.present, texts: h.present.texts.map((tx) => (tx.id === hit.id ? { ...tx, x: Math.round(nx * 1000) / 1000, y: Math.round(ny * 1000) / 1000 } : tx)) } }));
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  // ---------- Atalhos (só quando o foco não está num campo) ----------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement)?.isContentEditable) return;
      const mod = e.ctrlKey || e.metaKey;
      if (e.code === "Space") { e.preventDefault(); togglePlay(); }
      else if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
      else if (!mod && e.key.toLowerCase() === "s") { e.preventDefault(); split(); }
      else if (e.key === "Delete" || e.key === "Backspace") { if (selected) { e.preventDefault(); remove(); } }
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); seek(tRef.current + (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30)); }
      else if (e.key === "Home") seek(0);
      else if (e.key === "End") seek(total);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, undo, redo, split, remove, seek, selected, total]);

  // Libera os arquivos locais ao sair
  useEffect(() => () => { pauseAll(sources.current); }, []);

  // ---------- Exportar ----------
  async function runExport() {
    if (!project.clips.length && !project.texts.length) { toast.error("Coloque algo na linha do tempo antes de exportar."); return; }
    setPlaying(false);
    const abort = new AbortController();
    setExporting({ progress: 0, abort });
    try {
      const { blob, ext } = await exportProject(project, media, (f) => setExporting((x) => (x ? { ...x, progress: f } : x)), abort.signal);
      const name = `lanca-edicao-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.${ext}`;
      setExporting((x) => (x ? { ...x, progress: 1, url: URL.createObjectURL(blob), name } : x));
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error(errorMessage(e));
      setExporting(null);
    }
  }

  const sel = {
    clip: project.clips.find((c) => c.id === selected) ?? null,
    text: project.texts.find((x) => x.id === selected) ?? null,
    audio: project.audio.find((a) => a.id === selected) ?? null,
  };

  return (
    <div
      className="space-y-4"
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragOver(false); }}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files); }}
    >
      {/* Barra do projeto */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex rounded-full bg-surface-2 p-1" role="group" aria-label="Formato do vídeo">
          {(Object.keys(ASPECTS) as Aspect[]).map((a) => (
            <button key={a} type="button" onClick={() => commit((p) => ({ ...p, aspect: a }))} aria-pressed={project.aspect === a} title={ASPECTS[a].label}
              className={cn("h-8 rounded-full px-3.5 font-mono text-xs", project.aspect === a ? "bg-bg text-fg shadow-sm" : "text-muted hover:text-fg")}>{a}</button>
          ))}
        </div>
        <span className="text-sm text-muted">{ASPECTS[project.aspect].label} · edição no navegador, não gasta créditos</span>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={undo} disabled={!hist.past.length} aria-label="Desfazer (Ctrl+Z)"><Undo2 className="size-4" /></Button>
          <Button variant="ghost" size="sm" onClick={redo} disabled={!hist.future.length} aria-label="Refazer (Ctrl+Shift+Z)"><Redo2 className="size-4" /></Button>
          <Button onClick={runExport} disabled={!!exporting || total <= 0}><Download className="size-4" /> Exportar vídeo</Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_280px]">
        {/* Painel esquerdo: mídia, biblioteca e textos */}
        <aside className="flex min-h-0 flex-col rounded-2xl border border-line bg-surface lg:h-[560px]">
          <div className="flex gap-1 border-b border-line p-1.5" role="tablist">
            {([["midia", "Mídia", <Upload key="u" className="size-3.5" />], ["biblioteca", "Biblioteca", <Library key="l" className="size-3.5" />], ["texto", "Texto", <Type key="t" className="size-3.5" />]] as const).map(([id, label, icon]) => (
              <button key={id} type="button" role="tab" aria-selected={panel === id} onClick={() => setPanel(id)}
                className={cn("flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium", panel === id ? "bg-bg text-fg shadow-sm" : "text-muted hover:text-fg")}>{icon}{label}</button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {panel === "midia" && <MediaPanel media={media} importing={importing} onFiles={importFiles} onAdd={addMediaToTimeline} />}
            {panel === "biblioteca" && <LibraryPanel busy={importing} onPick={importFromLibrary} />}
            {panel === "texto" && (
              <div className="grid gap-2">
                <p className="text-xs text-muted">Entra no ponto do cursor. Arraste o texto na prévia para posicionar.</p>
                {(Object.keys(TEXT_DEFAULTS) as TextStyle[]).map((s) => <TextPreset key={s} style={s} onClick={() => newText(s)} />)}
              </div>
            )}
          </div>
        </aside>

        {/* Prévia */}
        <section className="flex min-w-0 flex-col items-center justify-center rounded-2xl border border-line bg-[#0e0e0c] p-4 lg:h-[560px]">
          <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
            <canvas
              ref={canvas}
              width={size.w}
              height={size.h}
              onPointerDown={onCanvasDown}
              className="max-h-[480px] max-w-full rounded-lg shadow-[0_20px_60px_-20px_rgba(0,0,0,0.7)]"
              style={{ aspectRatio: `${size.w} / ${size.h}` }}
              aria-label="Prévia do vídeo"
            />
            {!project.clips.length && !project.texts.length && (
              <label className={cn("absolute inset-6 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed text-center text-sm text-white/70", dragOver ? "border-white bg-white/10" : "border-white/25")}>
                <Film className="size-8" />
                <span className="max-w-60">Arraste seus vídeos, imagens e músicas para cá, ou clique para escolher</span>
                <input type="file" multiple accept="video/*,image/*,audio/*" className="sr-only" onChange={(e) => e.target.files && importFiles(e.target.files)} />
              </label>
            )}
          </div>
          <div className="mt-3 flex items-center gap-3 text-white">
            <button type="button" onClick={() => seek(0)} className="rounded-full p-2 hover:bg-white/10" aria-label="Voltar ao início"><SkipBack className="size-4" /></button>
            <button type="button" onClick={togglePlay} className="flex size-11 items-center justify-center rounded-full bg-white text-[#0e0e0c]" aria-label={playing ? "Pausar (espaço)" : "Tocar (espaço)"}>
              {playing ? <Pause className="size-5" /> : <Play className="size-5 translate-x-px" />}
            </button>
            <span className="font-mono text-sm tabular">{fmtTime(t)} <span className="text-white/50">/ {fmtTime(total)}</span></span>
          </div>
        </section>

        {/* Inspetor */}
        <aside className="rounded-2xl border border-line bg-surface p-4 lg:h-[560px] lg:overflow-y-auto">
          {sel.clip ? <ClipInspector clip={sel.clip} media={mediaMap.get(sel.clip.mediaId)} onChange={(patch) => patchClip(sel.clip!.id, patch)} />
            : sel.text ? <TextInspector item={sel.text} onChange={(patch, record) => patchText(sel.text!.id, patch, record)} onBegin={begin} />
            : sel.audio ? <AudioInspector item={sel.audio} media={mediaMap.get(sel.audio.mediaId)} onChange={(patch) => patchAudio(sel.audio!.id, patch)} />
            : <ProjectInfo project={project} />}
          {selected && (
            <Button variant="outline" size="sm" className="mt-5 w-full" onClick={remove}><Trash2 className="size-4" /> Excluir</Button>
          )}
        </aside>
      </div>

      {/* Barra da linha do tempo */}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={split} disabled={total <= 0}><Scissors className="size-4" /> Dividir <kbd className="ml-1 font-mono text-[10px] text-muted">S</kbd></Button>
        <Button variant="outline" size="sm" onClick={remove} disabled={!selected}><Trash2 className="size-4" /> Excluir</Button>
        <span className="ml-auto text-xs text-muted">Zoom</span>
        <Button variant="ghost" size="sm" onClick={() => setPps((v) => Math.max(10, v / 1.4))} aria-label="Diminuir zoom da linha do tempo"><Minus className="size-4" /></Button>
        <input type="range" min={10} max={200} value={pps} onChange={(e) => setPps(Number(e.target.value))} aria-label="Zoom da linha do tempo" className="w-28 accent-[var(--fg)]" />
        <Button variant="ghost" size="sm" onClick={() => setPps((v) => Math.min(200, v * 1.4))} aria-label="Aumentar zoom da linha do tempo"><Plus className="size-4" /></Button>
      </div>
      <Timeline project={project} media={mediaMap} t={t} pps={pps} selected={selected} onSeek={seek} onSelect={setSelected} onBegin={begin} onLive={live} />
      <p className="text-xs text-muted">Atalhos: espaço toca e pausa · S divide · Delete exclui · Ctrl+Z desfaz · setas andam um quadro (com Shift, um segundo).</p>

      {exporting && <ExportDialog state={exporting} onClose={() => { exporting.abort.abort(); if (exporting.url) URL.revokeObjectURL(exporting.url); setExporting(null); }} />}
    </div>
  );
}

// ---------- Painéis ----------

function MediaPanel({ media, importing, onFiles, onAdd }: { media: Media[]; importing: boolean; onFiles: (f: FileList) => void; onAdd: (m: Media) => void }) {
  return (
    <div className="space-y-3">
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-line-strong px-3 py-4 text-sm hover:border-fg">
        {importing ? <Spinner /> : <ImagePlus className="size-4" />} Importar do computador
        <input type="file" multiple accept="video/*,image/*,audio/*" className="sr-only" onChange={(e) => e.target.files && onFiles(e.target.files)} />
      </label>
      {media.length === 0 && <p className="text-xs text-muted">Vídeos, imagens e músicas. Os arquivos ficam no seu computador até você exportar.</p>}
      <ul className="grid grid-cols-2 gap-2">
        {media.map((m) => (
          <li key={m.id} className="group relative overflow-hidden rounded-lg border border-line bg-bg">
            {m.kind === "audio" ? (
              <div className="flex aspect-video items-center justify-center text-muted"><Music className="size-5" /></div>
            ) : (
              <img src={m.thumb ?? m.url} alt="" className="aspect-video w-full object-cover" />
            )}
            <p className="truncate px-1.5 py-1 text-[11px]">{m.name}</p>
            <button type="button" onClick={() => onAdd(m)} className="absolute top-1 right-1 rounded-full bg-fg px-2 py-0.5 text-[10px] font-medium text-bg opacity-0 group-hover:opacity-100 focus:opacity-100" aria-label={`Adicionar ${m.name} à linha do tempo`}>
              Adicionar
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function LibraryPanel({ busy, onPick }: { busy: boolean; onPick: (url: string, name: string, kind: "video" | "image") => void }) {
  const [items, setItems] = useState<{ id: string; url: string; thumb: string | null; title: string; kind: "video" | "image" }[] | null>(null);
  useEffect(() => {
    Promise.all([backend.listMyGenerations({ tool: "videos", limit: 30 }), backend.listMyGenerations({ tool: "criativos", limit: 30 })])
      .then(([v, c]) => setItems([...v, ...c]
        .filter((g) => g.file_url && (g.kind === "video" || g.kind === "image"))
        .map((g) => ({ id: g.id, url: g.file_url!, thumb: g.thumb_url, title: g.title || (g.kind === "video" ? "Vídeo" : "Criativo"), kind: g.kind as "video" | "image" }))))
      .catch(() => setItems([]));
  }, []);
  if (!items) return <div className="flex justify-center py-8"><Spinner /></div>;
  if (!items.length) return <p className="text-xs text-muted">Seus vídeos e criativos gerados nas ferramentas aparecem aqui.</p>;
  return (
    <ul className="grid grid-cols-2 gap-2">
      {items.map((g) => (
        <li key={g.id}>
          <button type="button" disabled={busy} onClick={() => onPick(g.url, g.title, g.kind)} className="block w-full overflow-hidden rounded-lg border border-line bg-bg text-left hover:border-fg disabled:opacity-50">
            {g.kind === "video" && !g.thumb ? <div className="flex aspect-video items-center justify-center text-muted"><Film className="size-5" /></div>
              : <img src={g.thumb ?? g.url} alt="" className="aspect-video w-full object-cover" />}
            <p className="truncate px-1.5 py-1 text-[11px]">{g.title}</p>
          </button>
        </li>
      ))}
    </ul>
  );
}

function TextPreset({ style, onClick }: { style: TextStyle; onClick: () => void }) {
  const look: Record<TextStyle, string> = {
    titulo: "font-display text-lg font-extrabold text-white [text-shadow:0_0_2px_#000,0_0_3px_#000]",
    legenda: "rounded-full bg-[#0e0e0c]/90 px-3 py-1 text-sm font-semibold text-white",
    destaque: "rounded-md bg-[#f8f7f3] px-2.5 py-1 font-display text-sm font-extrabold text-[#0e0e0c] uppercase",
    cta: "rounded-full bg-[#f8f7f3] px-4 py-1.5 font-display text-sm font-extrabold text-[#0e0e0c] uppercase",
  };
  return (
    <button type="button" onClick={onClick} className="flex h-16 items-center justify-center rounded-xl border border-line bg-gradient-to-br from-[#3b3a35] to-[#0e0e0c] hover:border-fg">
      <span className={look[style]}>{TEXT_DEFAULTS[style].label}</span>
    </button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="space-y-1.5"><p className="text-xs font-medium text-muted">{label}</p>{children}</div>;
}

function Chips<T extends string | number>({ value, options, onChange, format }: { value: T; options: T[]; onChange: (v: T) => void; format?: (v: T) => string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={String(o)} type="button" onClick={() => onChange(o)} aria-pressed={value === o}
          className={cn("rounded-full border px-2.5 py-1 text-xs", value === o ? "border-fg bg-fg text-bg" : "border-line text-fg hover:border-line-strong")}>{format ? format(o) : String(o)}</button>
      ))}
    </div>
  );
}

function Slider({ value, min, max, step, onChange, label }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; label: string }) {
  return <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} className="w-full accent-[var(--fg)]" />;
}

function ClipInspector({ clip, media, onChange }: { clip: Clip; media?: Media; onChange: (p: Partial<Clip>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="font-display text-lg font-bold">{media?.kind === "image" ? "Imagem" : "Trecho de vídeo"}</p>
        <p className="truncate text-xs text-muted">{media?.name} · {fmtTime(clipLen(clip))}</p>
      </div>
      {media?.kind === "video" && (
        <>
          <Field label="Velocidade"><Chips value={clip.speed} options={[0.5, 1, 1.5, 2]} onChange={(v) => onChange({ speed: v })} format={(v) => `${v}x`} /></Field>
          <Field label={`Volume · ${Math.round(clip.volume * 100)}%`}><Slider value={clip.volume} min={0} max={1} step={0.05} onChange={(v) => onChange({ volume: v })} label="Volume do trecho" /></Field>
        </>
      )}
      <Field label="Enquadramento"><Chips value={clip.fit} options={["cover", "contain"]} onChange={(v) => onChange({ fit: v })} format={(v) => (v === "cover" ? "Preencher" : "Caber")} /></Field>
      <Field label={`Zoom · ${clip.zoom.toFixed(2)}x`}><Slider value={clip.zoom} min={1} max={2} step={0.05} onChange={(v) => onChange({ zoom: v })} label="Zoom" /></Field>
      <Field label="Filtro"><Chips value={clip.filter} options={Object.keys(FILTERS) as Clip["filter"][]} onChange={(v) => onChange({ filter: v })} format={(v) => FILTERS[v].label} /></Field>
      <Field label="Entrada"><Chips value={clip.enter} options={["corte", "fade", "zoom"]} onChange={(v) => onChange({ enter: v })} format={(v) => (v === "corte" ? "Corte seco" : v === "fade" ? "Fade" : "Zoom")} /></Field>
    </div>
  );
}

function TextInspector({ item, onChange, onBegin }: { item: TextItem; onChange: (p: Partial<TextItem>, record?: boolean) => void; onBegin: () => void }) {
  return (
    <div className="space-y-5">
      <p className="font-display text-lg font-bold">Texto</p>
      <textarea
        value={item.text}
        onFocus={onBegin}
        onChange={(e) => onChange({ text: e.target.value }, false)}
        rows={3}
        className="w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm"
        aria-label="Texto"
      />
      <Field label="Estilo"><Chips value={item.style} options={Object.keys(TEXT_DEFAULTS) as TextStyle[]} onChange={(v) => onChange({ style: v })} format={(v) => TEXT_DEFAULTS[v].label} /></Field>
      <Field label="Animação"><Chips value={item.anim} options={["fade", "pop", "sobe", "digita"]} onChange={(v) => onChange({ anim: v })} format={(v) => ({ fade: "Fade", pop: "Pop", sobe: "Sobe", digita: "Digitando" })[v]} /></Field>
      <Field label="Tamanho"><Slider value={item.size} min={0.03} max={0.14} step={0.005} onChange={(v) => onChange({ size: v }, false)} label="Tamanho do texto" /></Field>
      <Field label="Posição"><Chips value={item.y < 0.35 ? "topo" : item.y > 0.65 ? "base" : "meio"} options={["topo", "meio", "base"]} onChange={(v) => onChange({ y: v === "topo" ? 0.2 : v === "meio" ? 0.5 : 0.8, x: 0.5 })} format={(v) => ({ topo: "Topo", meio: "Meio", base: "Base" })[v]} /></Field>
      <p className="text-xs text-muted">Dica: arraste o texto na prévia para posicionar livremente.</p>
    </div>
  );
}

function AudioInspector({ item, media, onChange }: { item: AudioItem; media?: Media; onChange: (p: Partial<AudioItem>) => void }) {
  return (
    <div className="space-y-5">
      <div>
        <p className="font-display text-lg font-bold">Áudio</p>
        <p className="truncate text-xs text-muted">{media?.name} · {fmtTime(item.out - item.in)}</p>
      </div>
      <Field label={`Volume · ${Math.round(item.volume * 100)}%`}><Slider value={item.volume} min={0} max={1} step={0.05} onChange={(v) => onChange({ volume: v })} label="Volume da música" /></Field>
      <Field label="Entrada e saída"><Chips value={item.fade ? "suave" : "seca"} options={["suave", "seca"]} onChange={(v) => onChange({ fade: v === "suave" })} format={(v) => (v === "suave" ? "Suave" : "Seca")} /></Field>
    </div>
  );
}

function ProjectInfo({ project }: { project: Project }) {
  return (
    <div className="space-y-4 text-sm">
      <p className="font-display text-lg font-bold">Projeto</p>
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className="text-xs text-muted">Formato</dt><dd className="font-mono">{project.aspect}</dd></div>
        <div><dt className="text-xs text-muted">Duração</dt><dd className="font-mono">{fmtTime(projectLen(project))}</dd></div>
        <div><dt className="text-xs text-muted">Trechos</dt><dd className="font-mono">{project.clips.length}</dd></div>
        <div><dt className="text-xs text-muted">Vídeo</dt><dd className="font-mono">{fmtTime(videoLen(project))}</dd></div>
      </dl>
      <p className="text-muted">Clique num item da linha do tempo ou num texto da prévia para ajustar.</p>
      <ol className="list-inside list-decimal space-y-1 text-muted">
        <li>Importe vídeos e imagens, ou traga da Biblioteca</li>
        <li>Corte com S, apare pelas bordas, arraste para reordenar</li>
        <li>Coloque textos e música</li>
        <li>Exporte e suba no Gerenciador</li>
      </ol>
    </div>
  );
}

function ExportDialog({ state, onClose }: { state: { progress: number; url?: string; name?: string }; onClose: () => void }) {
  const done = !!state.url;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e0e0c]/50 p-4" role="dialog" aria-modal="true" aria-label="Exportar vídeo">
      <div className="w-full max-w-md rounded-2xl bg-bg p-6 shadow-[var(--shadow-float)]">
        <div className="flex items-start justify-between">
          <p className="font-display text-xl font-bold">{done ? "Vídeo pronto" : "Exportando…"}</p>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-muted hover:text-fg" aria-label={done ? "Fechar" : "Cancelar exportação"}><X className="size-4" /></button>
        </div>
        {done ? (
          <>
            <video src={state.url} controls className="mt-4 max-h-72 w-full rounded-xl bg-[#0e0e0c]" />
            <a href={state.url} download={state.name} className="press mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-fg text-sm font-semibold text-bg">
              <Download className="size-4" /> Baixar {state.name?.endsWith(".mp4") ? "MP4" : "WebM"}
            </a>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">O vídeo é gravado em tempo real. Deixe esta aba aberta e visível até terminar.</p>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-fg transition-[width]" style={{ width: `${Math.round(state.progress * 100)}%` }} /></div>
            <p className="mt-2 font-mono text-xs text-muted tabular">{Math.round(state.progress * 100)}%</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={onClose}>Cancelar</Button>
          </>
        )}
      </div>
    </div>
  );
}
