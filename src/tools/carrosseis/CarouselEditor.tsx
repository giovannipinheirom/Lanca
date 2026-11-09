import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowLeft, ArrowUp, ChevronLeft, ChevronRight, Copy as CopyIcon, Download, Image as ImageIcon,
  Play, Plus, Redo2, Sparkles, Square, Trash2, Type, Undo2, UserRound,
} from "lucide-react";
import { Presenter } from "./Presenter";
import { creditsLabel } from "../../lib/offers";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { GenerationError, type Aspect, type Carousel, type CarouselData, type CarouselFormat, type CarouselLayer, type CarouselSlide } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Button, Input, Modal, Select, Spinner, Switch, Textarea } from "../../components/ui";
import { SlideView } from "./SlideView";
import { ImagePicker } from "./ImagePicker";
import { BASE_W, FONTS, FORMATS, heightOf, relayout, renumber, templateById, textsOf, uid } from "./templates";

type PickTarget = { kind: "bg" } | { kind: "layer"; id: string } | { kind: "new" } | { kind: "avatar" };

const ASPECT: Record<CarouselFormat, Aspect> = { "1:1": "1:1", "4:5": "4:5", "3:4": "4:5", "9:16": "9:16", "16:9": "16:9" };

function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="border-b border-line py-4 first:pt-0 last:border-0">
      <div className="mb-2.5 flex items-center justify-between">
        <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">{title}</p>
        {action}
      </div>
      <div className="space-y-2.5">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-xs">
      <span className="w-20 shrink-0 text-muted">{label}</span>
      <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
    </label>
  );
}

function Range({ value, min, max, step = 1, onChange, onStart }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; onStart: () => void }) {
  return (
    <>
      <input type="range" min={min} max={max} step={step} value={value} onPointerDown={onStart} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1 accent-[var(--primary)]" />
      <span className="w-10 text-right tabular-nums text-muted">{Math.round(value * 100) / 100}</span>
    </>
  );
}

const savedLabel = (at: Date | null, now: number) => {
  if (!at) return "Não salvo";
  const s = Math.round((now - at.getTime()) / 1000);
  return s < 5 ? "Salvo agora" : s < 60 ? `Salvo há ${s}s` : `Salvo há ${Math.floor(s / 60)} min`;
};

export function CarouselEditor({ carousel, onClose }: { carousel: Carousel; onClose: () => void }) {
  const { profile, plan, access, refresh, toolById } = useApp();
  const [model] = useModel("text");
  const navigate = useNavigate();

  const [name, setName] = useState(carousel.name);
  const [format, setFormat] = useState<CarouselFormat>(carousel.format);
  const [data, setData] = useState<CarouselData>(carousel.data);
  const [caption, setCaption] = useState(carousel.caption);
  const [current, setCurrent] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [past, setPast] = useState<{ data: CarouselData; format: CarouselFormat }[]>([]);
  const [future, setFuture] = useState<{ data: CarouselData; format: CarouselFormat }[]>([]);
  const [savedAt, setSavedAt] = useState<Date | null>(new Date(carousel.updated_at));
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [pick, setPick] = useState<PickTarget | null>(null);
  const [captionOpen, setCaptionOpen] = useState(false);
  const [captionBusy, setCaptionBusy] = useState(false);
  const [exporting, setExporting] = useState<"one" | "all" | "pdf" | null>(null);
  const [presenting, setPresenting] = useState(false);
  const isSlides = carousel.kind === "slides";
  const [exportMenu, setExportMenu] = useState(false);
  const canvasBox = useRef<HTMLDivElement>(null);
  const [canvasW, setCanvasW] = useState(420);
  const exportRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dataRef = useRef(data);
  dataRef.current = data;
  const first = useRef(true);

  const slides = data.slides;
  const slide: CarouselSlide | undefined = slides[Math.min(current, slides.length - 1)];
  const layer = slide?.layers.find((l) => l.id === selectedId) ?? null;
  const H = heightOf(format);

  // Snapshot para desfazer: chamado no começo de cada alteração (arrastar, digitar, mudar valor)
  const begin = useCallback(() => {
    setPast((p) => [...p.slice(-59), { data: dataRef.current, format }]);
    setFuture([]);
  }, [format]);

  const change = useCallback((fn: (d: CarouselData) => CarouselData) => setData((d) => fn(d)), []);

  const updateSlide = useCallback((fn: (s: CarouselSlide) => CarouselSlide) => {
    change((d) => ({ ...d, slides: d.slides.map((s, i) => (i === Math.min(current, d.slides.length - 1) ? fn(s) : s)) }));
  }, [change, current]);

  const updateLayer = useCallback((id: string, patch: Partial<CarouselLayer>) => {
    updateSlide((s) => ({ ...s, layers: s.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  }, [updateSlide]);

  function undo() {
    const prev = past[past.length - 1];
    if (!prev) return;
    setPast(past.slice(0, -1));
    setFuture([{ data, format }, ...future]);
    setData(prev.data);
    setFormat(prev.format);
  }

  function redo() {
    const next = future[0];
    if (!next) return;
    setFuture(future.slice(1));
    setPast([...past, { data, format }]);
    setData(next.data);
    setFormat(next.format);
  }

  // Salvamento automático
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(async () => {
      setSaving(true);
      try {
        await backend.saveCarousel(carousel.id, { name: name.trim() || "Carrossel", format, data, caption });
        setSavedAt(new Date());
      } catch (e) {
        toast.error(`Não foi possível salvar: ${errorMessage(e)}`);
      } finally {
        setSaving(false);
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [name, format, data, caption, carousel.id]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  // Tamanho do slide na tela: cabe na área disponível
  useEffect(() => {
    const el = canvasBox.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCanvasW(Math.max(220, Math.min(el.clientWidth - 32, ((el.clientHeight - 56) * BASE_W) / H, 620))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [H]);

  // Atalhos: Delete remove o elemento; Ctrl+Z / Ctrl+Y
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (presenting) return;
      if (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) { e.preventDefault(); removeLayer(selectedId); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function goTo(i: number) {
    setCurrent(Math.max(0, Math.min(slides.length - 1, i)));
    setSelectedId(null);
  }

  function addLayer(type: "text" | "shape" | "author", src?: string) {
    begin();
    const id = uid();
    const base = { id, x: 15, y: 40, w: 70, h: 12, rotation: 0, opacity: 1 };
    const l: CarouselLayer = type === "text"
      ? { ...base, type: "text", text: "Novo texto", size: 56, weight: 700, color: slide?.bg.color === "#ffffff" || slide?.bg.color === "#f5f5f4" ? "#111111" : "#ffffff", align: "center", font: "Inter", lineHeight: 1.2 }
      : type === "author" ? { ...base, type: "author", x: 6, y: 90, w: 60, h: 6, size: 30, color: "#ffffff", variant: "badge" }
        : { ...base, type: "shape", fill: "#6d5efc", radius: 24, h: 20 };
    updateSlide((s) => ({ ...s, layers: [...s.layers, src ? { ...base, type: "image", src, fit: "cover", radius: 24, y: 30, h: 35 } : l] }));
    setSelectedId(id);
  }

  function removeLayer(id: string) {
    begin();
    updateSlide((s) => ({ ...s, layers: s.layers.filter((l) => l.id !== id) }));
    setSelectedId(null);
  }

  function moveLayer(id: string, dir: -1 | 1) {
    begin();
    updateSlide((s) => {
      const i = s.layers.findIndex((l) => l.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= s.layers.length) return s;
      const layers = [...s.layers];
      [layers[i], layers[j]] = [layers[j], layers[i]];
      return { ...s, layers };
    });
  }

  function addSlide() {
    begin();
    const tpl = templateById(carousel.template);
    const built = tpl.build("conteudo", { title: "Novo slide", body: "Escreva aqui.", alt: "O outro lado" }, current + 1, slides.length + 1);
    const s: CarouselSlide = { id: uid(), ...built, bg: { ...built.bg, image: slide?.bg.image ?? null, overlay: slide?.bg.overlay ?? built.bg.overlay } };
    change((d) => ({ ...d, slides: renumber([...d.slides.slice(0, current + 1), s, ...d.slides.slice(current + 1)]) }));
    setCurrent(current + 1);
    setSelectedId(null);
  }

  function duplicateSlide() {
    if (!slide) return;
    begin();
    const copy: CarouselSlide = { ...structuredClone(slide), id: uid(), layers: slide.layers.map((l) => ({ ...l, id: uid() })) };
    change((d) => ({ ...d, slides: renumber([...d.slides.slice(0, current + 1), copy, ...d.slides.slice(current + 1)]) }));
    setCurrent(current + 1);
  }

  function deleteSlide() {
    if (slides.length <= 1) return toast.error("O carrossel precisa de pelo menos 1 slide");
    begin();
    change((d) => ({ ...d, slides: renumber(d.slides.filter((_, i) => i !== current)) }));
    setCurrent(Math.max(0, current - 1));
    setSelectedId(null);
  }

  function moveSlide(dir: -1 | 1) {
    const j = current + dir;
    if (j < 0 || j >= slides.length) return;
    begin();
    change((d) => {
      const list = [...d.slides];
      [list[current], list[j]] = [list[j], list[current]];
      return { ...d, slides: renumber(list) };
    });
    setCurrent(j);
  }

  function onPicked(url: string) {
    if (!pick) return;
    begin();
    if (pick.kind === "bg") updateSlide((s) => ({ ...s, bg: { ...s.bg, image: url, overlay: s.bg.overlay || 0.45 } }));
    else if (pick.kind === "layer") updateLayer(pick.id, { src: url });
    else if (pick.kind === "avatar") change((d) => ({ ...d, author: { ...d.author, avatar: url } }));
    else addLayer("text", url);
  }

  async function genCaption() {
    setCaptionBusy(true);
    try {
      const text = await backend.carouselCaption({ model, slides: slides.map((s) => { const t = textsOf(s); return { title: t.title, body: [t.body, t.alt].filter(Boolean).join(" / ") }; }), tone: "", cta: "" });
      setCaption(text);
      refresh().catch(() => {});
    } catch (e) {
      const msg = errorMessage(e);
      if (e instanceof GenerationError && ["NO_CREDITS", "TOOL_LOCKED", "EDIT_NEEDS_ACCESS"].includes(e.code ?? "")) toast.error(msg, { action: { label: "Ver planos", onClick: () => navigate("/configuracoes?aba=plano") } });
      else toast.error(msg);
    } finally {
      setCaptionBusy(false);
    }
  }

  // Exportar: desenha os slides em tamanho real fora da tela e converte em PNG (ZIP) ou PDF.
  // Slides 16:9 saem em 2x (2160 × 1216) para ficarem nítidos em tela grande.
  async function doExport(mode: "one" | "all" | "pdf") {
    setExportMenu(false);
    setExporting(mode);
    try {
      // Bibliotecas de exportação só carregam quando usadas (deixa o app mais leve)
      const [{ toPng, toJpeg }, { default: JSZip }] = await Promise.all([import("html-to-image"), import("jszip")]);
      await document.fonts.ready;
      await new Promise((r) => setTimeout(r, 400));
      const indexes = mode === "one" ? [current] : slides.map((_, i) => i);
      const ratio = isSlides ? 2 : 1;
      const pngs: { name: string; url: string }[] = [];
      for (const i of indexes) {
        const node = exportRefs.current[i];
        if (!node) continue;
        // No PDF vai JPEG (o jsPDF guarda PNG quase sem compressão: 10 slides passavam de 100 MB)
        const opts = { width: BASE_W, height: H, pixelRatio: ratio, cacheBust: true };
        pngs.push({ name: `slide-${String(i + 1).padStart(2, "0")}.png`, url: mode === "pdf" ? await toJpeg(node, { ...opts, quality: 0.9 }) : await toPng(node, opts) });
      }
      const base = (name.trim() || (isSlides ? "apresentacao" : "carrossel")).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w-]+/g, "-").toLowerCase();
      if (mode === "pdf") {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({ orientation: BASE_W >= H ? "landscape" : "portrait", unit: "px", format: [BASE_W, H], hotfixes: ["px_scaling"] });
        pngs.forEach((p, i) => {
          if (i > 0) pdf.addPage([BASE_W, H], BASE_W >= H ? "landscape" : "portrait");
          pdf.addImage(p.url, "JPEG", 0, 0, BASE_W, H);
        });
        pdf.save(`${base}.pdf`);
      } else if (mode === "one" && pngs[0]) {
        download(pngs[0].url, `${base}-${pngs[0].name}`);
      } else {
        const zip = new JSZip();
        pngs.forEach((p) => zip.file(p.name, p.url.split(",")[1], { base64: true }));
        if (caption.trim()) zip.file(isSlides ? "descricao.txt" : "legenda.txt", caption);
        if (isSlides && slides.some((s) => s.notes?.trim())) {
          zip.file("notas-do-apresentador.txt", slides.map((s, i) => `Slide ${i + 1} — ${textsOf(s).title}\n${s.notes ?? ""}`).join("\n\n"));
        }
        const blob = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(blob);
        download(url, `${base}.zip`);
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }
      toast.success(mode === "one" ? "Slide exportado!" : mode === "pdf" ? `PDF com ${pngs.length} slides pronto!` : `${pngs.length} slides exportados!`);
    } catch (e) {
      console.error(e);
      toast.error("Não foi possível exportar. Se usou imagem de outro site, envie-a do computador e tente de novo.");
    } finally {
      setExporting(null);
    }
  }

  function download(url: string, filename: string) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
  }

  const titleLayer = slide?.layers.find((l) => l.role === "title");
  const canCaptionAi = access.carrosseis?.status === "full" || profile?.role === "admin";
  const captionNote = profile?.role === "admin" ? "Administrador: sem custo." : plan?.byok ? "Usa a sua chave de API." : `Custa ${creditsLabel(toolById("carrosseis")?.extra_credit_cost ?? 1)}.`;

  if (!slide) return null;

  return (
    <div className="flex h-[calc(100vh-11rem)] min-h-[620px] flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Voltar para Meus carrosséis"><ArrowLeft className="size-4" /></button>
        <input value={name} onChange={(e) => setName(e.target.value)} className="w-52 min-w-0 rounded-md bg-transparent px-1 py-0.5 text-sm font-medium outline-none hover:bg-surface-2 focus:bg-surface-2" aria-label="Nome do carrossel" />
        <div className="flex items-center gap-1 text-xs text-muted">
          <button onClick={() => goTo(current - 1)} disabled={current === 0} className="rounded p-1 hover:bg-surface-2 disabled:opacity-30" aria-label="Slide anterior"><ChevronLeft className="size-4" /></button>
          Slide {current + 1} de {slides.length}
          <button onClick={() => goTo(current + 1)} disabled={current === slides.length - 1} className="rounded p-1 hover:bg-surface-2 disabled:opacity-30" aria-label="Próximo slide"><ChevronRight className="size-4" /></button>
        </div>
        <div className="flex gap-0.5 rounded-lg bg-surface-2 p-0.5">
          {FORMATS.filter((f) => !isSlides || f.id === "16:9").map((f) => (
            <button key={f.id} onClick={() => { if (f.id !== format) { begin(); setFormat(f.id); } }} className={cn("rounded-md px-2 py-1 text-xs", format === f.id ? "bg-surface font-semibold shadow-sm" : "text-muted hover:text-fg")}>{f.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={undo} disabled={!past.length} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 disabled:opacity-40" title="Desfazer (Ctrl+Z)" aria-label="Desfazer"><Undo2 className="size-4" /></button>
          <button onClick={redo} disabled={!future.length} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 disabled:opacity-40" title="Refazer (Ctrl+Y)" aria-label="Refazer"><Redo2 className="size-4" /></button>
        </div>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted">{saving ? <><Spinner className="size-3.5" /> Salvando...</> : savedLabel(savedAt, now)}</span>
        {isSlides
          ? <Button size="sm" variant="outline" onClick={() => setPresenting(true)}><Play className="size-3.5" /> Apresentar</Button>
          : <Button size="sm" variant="outline" onClick={() => setCaptionOpen(true)}><Sparkles className="size-3.5" /> Legenda IA</Button>}
        <div className="relative">
          <Button size="sm" variant="brand" onClick={() => setExportMenu(!exportMenu)} loading={!!exporting}><Download className="size-3.5" /> Exportar</Button>
          {exportMenu && (
            <div className="absolute top-10 right-0 z-20 w-56 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-xl" onMouseLeave={() => setExportMenu(false)}>
              {isSlides && <button onClick={() => doExport("pdf")} className="block w-full px-3 py-2 text-left text-sm font-medium hover:bg-surface-2">PDF (todos os slides)</button>}
              <button onClick={() => doExport("one")} className="block w-full px-3 py-2 text-left text-sm hover:bg-surface-2">Este slide (PNG)</button>
              <button onClick={() => doExport("all")} className="block w-full px-3 py-2 text-left text-sm hover:bg-surface-2">{isSlides ? "Todos os slides (ZIP + notas)" : "Todos os slides (ZIP + legenda)"}</button>
            </div>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Slides */}
        <div className="scroll-thin flex shrink-0 gap-2 overflow-auto border-line p-3 max-lg:order-2 max-lg:border-t lg:w-36 lg:flex-col lg:border-r">
          {slides.map((s, i) => (
            <button key={s.id} onClick={() => goTo(i)} className={cn("relative shrink-0 overflow-hidden rounded-lg border-2 transition", i === current ? "border-primary" : "border-transparent hover:border-line")}>
              <SlideView slide={s} data={data} format={format} width={100} />
              <span className="absolute top-1 left-1 rounded bg-black/60 px-1 text-[10px] font-bold text-white">{i + 1}</span>
            </button>
          ))}
          <button onClick={addSlide} className="flex shrink-0 items-center justify-center gap-1 rounded-lg border-2 border-dashed border-line px-2 py-3 text-xs text-muted hover:border-primary/50 hover:text-primary"><Plus className="size-3.5" /> Novo slide</button>
        </div>

        {/* Slide em edição */}
        <div ref={canvasBox} className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 overflow-auto bg-surface-2 p-4 max-lg:order-1 max-lg:min-h-[60vh]">
          <div className="rounded-lg shadow-xl">
            <SlideView
              slide={slide}
              data={data}
              format={format}
              width={canvasW}
              editable
              selectedId={selectedId}
              onSelect={setSelectedId}
              onBeginChange={begin}
              onChangeLayer={updateLayer}
            />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1 text-xs text-muted">
            <span>Arraste para mover · dois cliques para editar o texto · canto roxo redimensiona</span>
            <span className="mx-1">|</span>
            <button onClick={() => moveSlide(-1)} disabled={current === 0} className="rounded p-1 hover:bg-surface disabled:opacity-30" title="Mover slide para a esquerda"><ChevronLeft className="size-3.5" /></button>
            <button onClick={() => moveSlide(1)} disabled={current === slides.length - 1} className="rounded p-1 hover:bg-surface disabled:opacity-30" title="Mover slide para a direita"><ChevronRight className="size-3.5" /></button>
            <button onClick={duplicateSlide} className="rounded p-1 hover:bg-surface" title="Duplicar slide"><CopyIcon className="size-3.5" /></button>
            <button onClick={deleteSlide} className="rounded p-1 hover:bg-surface hover:text-danger" title="Excluir slide"><Trash2 className="size-3.5" /></button>
          </div>
        </div>

        {/* Painel lateral */}
        <div className="scroll-thin overflow-y-auto border-line p-4 max-lg:order-3 max-lg:border-t lg:w-80 lg:border-l">
          <Section title="Adicionar">
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: "Texto", icon: Type, run: () => addLayer("text") },
                { label: "Imagem", icon: ImageIcon, run: () => setPick({ kind: "new" }) },
                { label: "Forma", icon: Square, run: () => addLayer("shape") },
                { label: "Autor", icon: UserRound, run: () => addLayer("author") },
              ].map((b) => (
                <button key={b.label} onClick={b.run} className="flex flex-col items-center gap-1 rounded-xl border border-line py-2 text-[11px] hover:border-primary/50 hover:text-primary">
                  <b.icon className="size-4" /> {b.label}
                </button>
              ))}
            </div>
          </Section>

          {layer && (
            <Section title={layer.type === "text" ? "Texto selecionado" : layer.type === "image" ? "Imagem selecionada" : layer.type === "author" ? "Selo do autor" : "Forma selecionada"}
              action={<button onClick={() => removeLayer(layer.id)} className="rounded p-1 text-muted hover:text-danger" aria-label="Excluir elemento"><Trash2 className="size-3.5" /></button>}>
              {layer.type === "text" && (
                <>
                  <Textarea className="min-h-16 text-sm" value={layer.text ?? ""} onFocus={begin} onChange={(e) => updateLayer(layer.id, { text: e.target.value })} />
                  <Row label="Fonte">
                    <Select className="h-8 text-xs" value={layer.font} onChange={(e) => { begin(); updateLayer(layer.id, { font: e.target.value }); }}>
                      {FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                    </Select>
                  </Row>
                  <Row label="Tamanho"><Range value={layer.size ?? 48} min={14} max={180} onStart={begin} onChange={(v) => updateLayer(layer.id, { size: v })} /></Row>
                  <Row label="Peso">
                    <Select className="h-8 text-xs" value={layer.weight} onChange={(e) => { begin(); updateLayer(layer.id, { weight: Number(e.target.value) }); }}>
                      {[400, 500, 600, 700, 800, 900].map((w) => <option key={w} value={w}>{w}</option>)}
                    </Select>
                  </Row>
                  <Row label="Cor">
                    <input type="color" value={(layer.color ?? "#ffffff").slice(0, 7)} onFocus={begin} onChange={(e) => updateLayer(layer.id, { color: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent" />
                    <div className="flex gap-0.5">
                      {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, Icon]) => (
                        <button key={a} onClick={() => { begin(); updateLayer(layer.id, { align: a }); }} className={cn("rounded p-1.5", layer.align === a ? "bg-primary/10 text-primary" : "text-muted hover:bg-surface-2")} aria-label={`Alinhar ${a}`}><Icon className="size-3.5" /></button>
                      ))}
                    </div>
                  </Row>
                  <Row label="Sombra"><Switch checked={!!layer.shadow} onChange={(v) => { begin(); updateLayer(layer.id, { shadow: v }); }} label="Sombra no texto" /></Row>
                  <Row label="Maiúsculas"><Switch checked={!!layer.uppercase} onChange={(v) => { begin(); updateLayer(layer.id, { uppercase: v }); }} label="Maiúsculas" /></Row>
                  <Row label="Fundo">
                    <Switch checked={!!layer.bg} onChange={(v) => { begin(); updateLayer(layer.id, { bg: v ? "#000000aa" : undefined, radius: v ? 16 : undefined }); }} label="Fundo atrás do texto" />
                    {layer.bg && <input type="color" value={layer.bg.slice(0, 7)} onFocus={begin} onChange={(e) => updateLayer(layer.id, { bg: `${e.target.value}cc` })} className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent" />}
                  </Row>
                </>
              )}
              {layer.type === "image" && (
                <>
                  <Button size="sm" variant="outline" className="w-full" onClick={() => setPick({ kind: "layer", id: layer.id })}><ImageIcon className="size-3.5" /> {layer.src ? "Substituir imagem" : "Escolher imagem"}</Button>
                  <Row label="Ajuste">
                    <Select className="h-8 text-xs" value={layer.fit} onChange={(e) => { begin(); updateLayer(layer.id, { fit: e.target.value as "cover" | "contain" }); }}>
                      <option value="cover">Preencher</option>
                      <option value="contain">Inteira</option>
                    </Select>
                  </Row>
                  <Row label="Zoom"><Range value={layer.zoom ?? 1} min={1} max={3} step={0.05} onStart={begin} onChange={(v) => updateLayer(layer.id, { zoom: v })} /></Row>
                  <Row label="Cantos"><Range value={layer.radius ?? 0} min={0} max={200} onStart={begin} onChange={(v) => updateLayer(layer.id, { radius: v })} /></Row>
                </>
              )}
              {layer.type === "shape" && (
                <>
                  <Row label="Cor"><input type="color" value={(layer.fill ?? "#000000").slice(0, 7)} onFocus={begin} onChange={(e) => updateLayer(layer.id, { fill: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent" /></Row>
                  <Row label="Cantos"><Range value={layer.radius ?? 0} min={0} max={200} onStart={begin} onChange={(v) => updateLayer(layer.id, { radius: v })} /></Row>
                </>
              )}
              {layer.type === "author" && (
                <>
                  <Row label="Estilo">
                    <Select className="h-8 text-xs" value={layer.variant} onChange={(e) => { begin(); updateLayer(layer.id, { variant: e.target.value as "badge" | "tweet" }); }}>
                      <option value="badge">Selo (foto + @)</option>
                      <option value="tweet">Tweet (nome em cima)</option>
                    </Select>
                  </Row>
                  <Row label="Tamanho"><Range value={layer.size ?? 30} min={14} max={80} onStart={begin} onChange={(v) => updateLayer(layer.id, { size: v })} /></Row>
                  <Row label="Cor"><input type="color" value={(layer.color ?? "#ffffff").slice(0, 7)} onFocus={begin} onChange={(e) => updateLayer(layer.id, { color: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent" /></Row>
                </>
              )}
              <Row label="Largura"><Range value={layer.w} min={4} max={120} onStart={begin} onChange={(v) => updateLayer(layer.id, { w: v })} /></Row>
              <Row label="Altura"><Range value={layer.h} min={3} max={120} onStart={begin} onChange={(v) => updateLayer(layer.id, { h: v })} /></Row>
              <Row label="Posição X"><Range value={layer.x} min={-20} max={100} onStart={begin} onChange={(v) => updateLayer(layer.id, { x: v })} /></Row>
              <Row label="Posição Y"><Range value={layer.y} min={-20} max={100} onStart={begin} onChange={(v) => updateLayer(layer.id, { y: v })} /></Row>
              <Row label="Rotação"><Range value={layer.rotation} min={-180} max={180} onStart={begin} onChange={(v) => updateLayer(layer.id, { rotation: v })} /></Row>
              <Row label="Opacidade"><Range value={layer.opacity} min={0} max={1} step={0.05} onStart={begin} onChange={(v) => updateLayer(layer.id, { opacity: v })} /></Row>
            </Section>
          )}

          <Section title="Fundo do slide">
            <Row label="Cor"><input type="color" value={slide.bg.color.slice(0, 7)} onFocus={begin} onChange={(e) => updateSlide((s) => ({ ...s, bg: { ...s.bg, color: e.target.value } }))} className="h-8 w-10 cursor-pointer rounded border border-line bg-transparent" /></Row>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="flex-1" onClick={() => setPick({ kind: "bg" })}><ImageIcon className="size-3.5" /> {slide.bg.image ? "Trocar imagem" : "Imagem de fundo"}</Button>
              {slide.bg.image && <Button size="sm" variant="ghost" onClick={() => { begin(); updateSlide((s) => ({ ...s, bg: { ...s.bg, image: null } })); }}>Remover</Button>}
            </div>
            {slide.bg.image && (
              <>
                <Row label="Posição X"><Range value={slide.bg.x} min={0} max={100} onStart={begin} onChange={(v) => updateSlide((s) => ({ ...s, bg: { ...s.bg, x: v } }))} /></Row>
                <Row label="Posição Y"><Range value={slide.bg.y} min={0} max={100} onStart={begin} onChange={(v) => updateSlide((s) => ({ ...s, bg: { ...s.bg, y: v } }))} /></Row>
                <Row label="Zoom"><Range value={slide.bg.zoom} min={1} max={3} step={0.05} onStart={begin} onChange={(v) => updateSlide((s) => ({ ...s, bg: { ...s.bg, zoom: v } }))} /></Row>
                <Row label="Escurecer"><Range value={slide.bg.overlay} min={0} max={0.9} step={0.05} onStart={begin} onChange={(v) => updateSlide((s) => ({ ...s, bg: { ...s.bg, overlay: v } }))} /></Row>
                <Button size="sm" variant="ghost" className="w-full" onClick={() => { begin(); change((d) => ({ ...d, slides: d.slides.map((s) => ({ ...s, bg: { ...slide.bg } })) })); toast.success("Fundo aplicado em todos os slides"); }}>Usar este fundo em todos os slides</Button>
              </>
            )}
            {titleLayer && (
              <Row label="Sombra título"><Switch checked={!!titleLayer.shadow} onChange={(v) => { begin(); updateLayer(titleLayer.id, { shadow: v }); }} label="Sombra para destaque do título" /></Row>
            )}
          </Section>

          {isSlides && (
            <Section title="Notas do apresentador">
              <Textarea
                className="min-h-28 text-sm"
                placeholder="O que você fala neste slide. Aparece no modo Apresentar (tecla N) e no ZIP."
                value={slide.notes ?? ""}
                onFocus={begin}
                onChange={(e) => updateSlide((s) => ({ ...s, notes: e.target.value }))}
              />
            </Section>
          )}

          <Section title="Layout do slide">
            <Select className="h-9 text-sm" value={slide.layout} onChange={(e) => { begin(); updateSlide((s) => relayout(carousel.template, s, e.target.value as CarouselSlide["layout"], current, slides.length)); setSelectedId(null); }}>
              <option value="capa">Capa</option>
              <option value="conteudo">Conteúdo</option>
              <option value="cta">Chamada final (CTA)</option>
            </Select>
            <p className="text-[11px] text-muted">Reorganiza este slide no layout do template ({templateById(carousel.template).name}), mantendo os textos.</p>
          </Section>

          <Section title="Camadas">
            <ul className="space-y-1">
              {[...slide.layers].reverse().map((l) => (
                <li key={l.id} className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-xs", selectedId === l.id ? "bg-primary/10 text-primary" : "hover:bg-surface-2")}>
                  <button onClick={() => setSelectedId(l.id)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
                    {l.type === "text" ? <Type className="size-3.5 shrink-0" /> : l.type === "image" ? <ImageIcon className="size-3.5 shrink-0" /> : l.type === "author" ? <UserRound className="size-3.5 shrink-0" /> : <Square className="size-3.5 shrink-0" />}
                    <span className="truncate">{l.type === "text" ? l.text || "Texto" : l.type === "image" ? "Imagem" : l.type === "author" ? "Autor" : "Forma"}</span>
                  </button>
                  <button onClick={() => moveLayer(l.id, 1)} className="rounded p-0.5 text-muted hover:text-fg" aria-label="Trazer para frente"><ArrowUp className="size-3" /></button>
                  <button onClick={() => moveLayer(l.id, -1)} className="rounded p-0.5 text-muted hover:text-fg" aria-label="Enviar para trás"><ArrowDown className="size-3" /></button>
                </li>
              ))}
            </ul>
          </Section>

          <Section title={isSlides ? "Selo do apresentador (todos os slides)" : "Selo de autor (todos os slides)"}>
            <div className="flex items-center gap-2">
              <button onClick={() => setPick({ kind: "avatar" })} className="size-10 shrink-0 overflow-hidden rounded-full border border-line bg-surface-2" aria-label="Trocar foto do autor">
                {data.author.avatar ? <img src={data.author.avatar} alt="" className="size-full object-cover" /> : <UserRound className="m-auto size-5 text-muted" />}
              </button>
              <div className="min-w-0 flex-1 space-y-1.5">
                <Input className="h-8 text-xs" placeholder="Nome" value={data.author.name} onFocus={begin} onChange={(e) => change((d) => ({ ...d, author: { ...d.author, name: e.target.value } }))} />
                <Input className="h-8 text-xs" placeholder="@seuperfil" value={data.author.handle} onFocus={begin} onChange={(e) => change((d) => ({ ...d, author: { ...d.author, handle: e.target.value.replace(/^@/, "") } }))} />
              </div>
            </div>
            <Row label="Mostrar"><Switch checked={data.author.show} onChange={(v) => { begin(); change((d) => ({ ...d, author: { ...d.author, show: v } })); }} label="Mostrar selo do autor" /></Row>
          </Section>
        </div>
      </div>

      {/* Slides em tamanho real (fora da tela) só durante a exportação */}
      {exporting && (
        <div aria-hidden style={{ position: "fixed", left: -20000, top: 0 }}>
          {slides.map((s, i) => (
            <SlideView key={s.id} ref={(el) => { exportRefs.current[i] = el; }} slide={s} data={data} format={format} width={BASE_W} />
          ))}
        </div>
      )}

      {presenting && <Presenter slides={slides} data={data} format={format} start={current} onClose={(i) => { setPresenting(false); goTo(i); }} />}

      <ImagePicker kind={carousel.kind} open={!!pick} onClose={() => setPick(null)} onPick={onPicked} aspect={pick?.kind === "bg" ? ASPECT[format] : "1:1"} title={pick?.kind === "bg" ? "Imagem de fundo" : pick?.kind === "avatar" ? "Foto do autor" : "Adicionar imagem"} />

      <Modal
        open={captionOpen}
        onClose={() => setCaptionOpen(false)}
        title="Legenda do post"
        wide
        footer={(
          <>
            <Button variant="outline" onClick={() => navigator.clipboard.writeText(caption).then(() => toast.success("Legenda copiada"))} disabled={!caption.trim()}><CopyIcon className="size-4" /> Copiar</Button>
            {canCaptionAi && <Button variant="brand" onClick={genCaption} loading={captionBusy}><Sparkles className="size-4" /> {caption ? "Gerar outra com IA" : "Gerar com IA"}</Button>}
          </>
        )}
      >
        <Textarea className="min-h-64 text-sm" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="A legenda aparece aqui. Você pode editar à vontade." />
        <p className="mt-2 text-xs text-muted">{canCaptionAi ? `Legenda IA a partir dos textos dos slides. ${captionNote}` : "A legenda que veio com o roteiro pode ser editada aqui. A Legenda IA avulsa faz parte do acesso completo."}</p>
      </Modal>
    </div>
  );
}
