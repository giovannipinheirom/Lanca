import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Dna, Link2, Search, Sparkles, Square, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { inputImageSrc } from "../../lib/images";
import type { Generation, InputImage, ThumbDna, YoutubeVideo } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Button, Card, Field, Input, Modal, Spinner, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";
import { LockCard } from "../../components/LockCard";
import { BlockedBanner, ResultCard } from "../ResultCard";
import { useImageRuns } from "../useImageRuns";

type Source = "clonar" | "youtube" | "zero";

interface Reference {
  image: InputImage | null; // enviada pelo usuário
  url: string | null; // capa do YouTube
  preview: string;
}

// Extrai o ID de um link do YouTube (watch, youtu.be, shorts, embed) ou aceita o próprio ID
function youtubeId(text: string) {
  const t = text.trim();
  if (/^[\w-]{11}$/.test(t)) return t;
  return t.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/)?.[1] ?? null;
}

// A capa em alta resolução nem sempre existe; testa e cai para a de qualidade média
function bestThumb(id: string) {
  return new Promise<string>((resolve) => {
    const hi = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth > 200 ? hi : `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
    img.onerror = () => resolve(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
    img.src = hi;
  });
}

function Steps({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-1.5" aria-label={`Passo ${current} de 3`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className="flex items-center gap-1.5">
          <span className={cn("size-2 rounded-full", n <= current ? "bg-primary" : "bg-line")} />
          {n < 3 && <span className={cn("h-px w-6", n < current ? "bg-primary" : "bg-line")} />}
        </span>
      ))}
    </div>
  );
}

export default function ThumbnailsCreate() {
  const { access, profile, refresh } = useApp();
  const [imageModel] = useModel("image");
  const [textModel] = useModel("text");
  const onGenerated = useCallback(() => { refresh().catch(() => {}); }, [refresh]);
  const runs = useImageRuns(onGenerated);

  const [source, setSource] = useState<Source>("clonar");
  const [step, setStep] = useState<"source" | "config">("source");
  const [url, setUrl] = useState("");
  const [upload, setUpload] = useState<InputImage[]>([]);
  const [reference, setReference] = useState<Reference | null>(null);
  const [dna, setDna] = useState<ThumbDna | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [query, setQuery] = useState("");
  const [videos, setVideos] = useState<YoutubeVideo[] | null>(null);
  const [searching, setSearching] = useState(false);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [highlight, setHighlight] = useState("");
  const [topic, setTopic] = useState("");
  const [instructions, setInstructions] = useState("");
  const [person, setPerson] = useState<InputImage[]>([]);
  const [count, setCount] = useState(2);
  const [preview, setPreview] = useState<string | null>(null);
  const [history, setHistory] = useState<Generation[]>([]);

  useEffect(() => {
    backend.listMyGenerations({ tool: "thumbnails", limit: 12 }).then(setHistory).catch(() => {});
  }, [runs.items.length, runs.busy]);

  if (access.thumbnails?.status === "locked" && runs.items.length === 0) return <LockCard id="thumbnails" />;

  async function analyze(ref: Reference) {
    setReference(ref);
    setDna(null);
    setAnalyzing(true);
    try {
      setDna(await backend.analyzeThumbnail({ reference: ref.image, reference_url: ref.url, model: textModel }));
      setStep("config");
    } catch (e) {
      // Sem o DNA a geração ainda funciona, só usando a imagem de referência
      toast.error(`${errorMessage(e)} A geração vai usar só a imagem de referência.`);
      setStep("config");
    } finally {
      setAnalyzing(false);
    }
  }

  async function fromUrl(e?: FormEvent) {
    e?.preventDefault();
    const id = youtubeId(url);
    if (!id) return toast.error("Link do YouTube inválido");
    const thumb = await bestThumb(id);
    analyze({ image: null, url: thumb, preview: thumb });
  }

  async function search(e: FormEvent) {
    e.preventDefault();
    setSearching(true);
    try {
      setVideos(await backend.youtubeSearch(query));
    } catch (err) {
      toast.error(errorMessage(err));
      setVideos([]);
    } finally {
      setSearching(false);
    }
  }

  function generate() {
    if (!title.trim()) return toast.error("Escreva o título principal");
    runs.run(count, (i) => backend.generateImage({
      tool: "thumbnails",
      model: imageModel,
      title,
      subtitle,
      highlight,
      topic,
      instructions,
      reference: reference?.image ?? null,
      reference_url: reference?.url ?? null,
      dna,
      person: person[0] ?? null,
      variation: i,
    }));
  }

  function backToSource() {
    setStep("source");
    setReference(null);
    setDna(null);
    setUpload([]);
  }

  const historyGrid = history.length > 0 && (
    <section className="mt-10">
      <h3 className="mb-3 flex items-center gap-2 font-display font-semibold"><Sparkles className="size-4 text-primary" /> Suas thumbnails</h3>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {history.map((g) => (
          <button key={g.id} onClick={() => g.file_url && setPreview(g.file_url)} className="text-left">
            <img src={g.thumb_url ?? g.file_url ?? ""} alt={g.title} className="aspect-video w-full rounded-xl border border-line object-cover" />
            <p className="mt-1 truncate text-xs font-medium uppercase">{g.title}</p>
          </button>
        ))}
      </div>
    </section>
  );

  const previewModal = (
    <Modal open={!!preview} onClose={() => setPreview(null)} title="Thumbnail" wide>
      {preview && <img src={preview} alt="" className="w-full rounded-xl" />}
    </Modal>
  );

  if (step === "source") {
    return (
      <div>
        <div className="mb-8 flex justify-center gap-2">
          {([["clonar", "Clonar capa"], ["youtube", "Buscar YouTube"], ["zero", "Criar do zero"]] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => { setSource(id); if (id === "zero") { setReference(null); setDna(null); setStep("config"); } }}
              className={cn("rounded-full px-4 py-2 text-xs font-semibold tracking-wider uppercase transition", source === id ? "bg-primary text-white" : "text-muted hover:bg-surface-2")}
            >
              {label}
            </button>
          ))}
        </div>

        {analyzing ? (
          <div className="mx-auto max-w-2xl text-center">
            {reference && <img src={reference.preview} alt="" className="mx-auto aspect-video w-full rounded-2xl border border-line object-cover opacity-70" />}
            <div className="mt-6 flex items-center justify-center gap-2 text-sm text-muted"><Spinner className="text-primary" /> Extraindo DNA visual da capa...</div>
          </div>
        ) : source === "clonar" ? (
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-xl font-bold">1. Capa de Referência</h2>
            <p className="mt-1 text-sm text-muted">Suba uma thumbnail OU cole a URL do vídeo. A IA extrai o DNA visual e recria do zero.</p>
            <Card className="mt-6 p-6 text-left">
              <form onSubmit={fromUrl}>
                <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Cole a URL do YouTube</p>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Link2 className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                    <Input className="pl-9" placeholder="https://youtube.com/watch?v=..." value={url} onChange={(e) => setUrl(e.target.value)} />
                  </div>
                  <Button type="submit" disabled={!url.trim()}>Analisar</Button>
                </div>
              </form>
              <p className="my-4 text-center text-xs text-muted">ou</p>
              <div className="flex justify-center">
                <ImageDrop
                  images={upload}
                  large
                  label="Clique ou arraste uma thumbnail"
                  onChange={(list) => { setUpload(list); if (list[0]) analyze({ image: list[0], url: null, preview: inputImageSrc(list[0]) }); }}
                />
              </div>
            </Card>
          </div>
        ) : (
          <div className="mx-auto max-w-4xl">
            <form onSubmit={search} className="mx-auto flex max-w-2xl gap-2">
              <div className="relative flex-1">
                <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <Input className="pl-9" placeholder="Busque um vídeo ou canal (ex.: mrbeast)" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <Button type="submit" loading={searching} disabled={query.trim().length < 2}>Buscar</Button>
            </form>
            {videos && videos.length === 0 && <p className="mt-6 text-center text-sm text-muted">Nenhum vídeo encontrado.</p>}
            {videos && videos.length > 0 && (
              <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3">
                {videos.map((v) => (
                  <button key={v.id} onClick={async () => { const t = await bestThumb(v.id); analyze({ image: null, url: t, preview: t }); }} className="text-left">
                    <img src={v.thumb} alt="" className="aspect-video w-full rounded-xl border border-line object-cover transition hover:opacity-90" />
                    <p className="mt-1 line-clamp-2 text-sm font-medium">{v.title}</p>
                    <p className="text-xs text-muted">{v.channel}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {historyGrid}
        {previewModal}
      </div>
    );
  }

  const done = runs.items.filter((i) => i.status === "done").length;

  return (
    <div>
      <div className="mb-5 flex items-center gap-3">
        <button onClick={backToSource} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Voltar"><ArrowLeft className="size-4" /></button>
        <Steps current={runs.items.length ? 3 : 2} />
      </div>
      <BlockedBanner blocked={runs.blocked} />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card className="space-y-4 self-start p-5">
          <div>
            <p className="flex items-center gap-2 font-display font-semibold"><Wand2 className="size-4 text-primary" /> Configurar geração</p>
            <p className="text-xs text-muted">A IA gera thumbnails reais. 16:9 fixo.</p>
          </div>
          {reference && (
            <div className="rounded-xl bg-surface-2 p-3">
              <img src={reference.preview} alt="Capa de referência" className="aspect-video w-full rounded-lg object-cover" />
              {dna && (
                <details className="mt-2 text-xs text-muted">
                  <summary className="flex cursor-pointer items-center gap-1 font-medium text-primary"><Dna className="size-3.5" /> DNA visual da capa</summary>
                  <p className="mt-2"><strong className="text-fg">Ideia:</strong> {dna.resumo}</p>
                  <p><strong className="text-fg">Layout:</strong> {dna.layout}</p>
                  <p><strong className="text-fg">Tipografia:</strong> {dna.tipografia}</p>
                  <p><strong className="text-fg">Emoção:</strong> {dna.emocao}</p>
                  <div className="mt-1 flex gap-1">{dna.cores.map((c) => <span key={c} title={c} className="size-4 rounded border border-line" style={{ background: c }} />)}</div>
                </details>
              )}
            </div>
          )}
          {!reference && (
            <Field label="Sobre o que é o vídeo?">
              <Textarea className="min-h-16" placeholder="Ex.: 7 dias vivendo só com R$ 100 no supermercado" value={topic} onChange={(e) => setTopic(e.target.value)} />
            </Field>
          )}
          <Field label="Título principal"><Input placeholder="EX: GANHEI 50 MIL EM 7 DIAS" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Subtítulo (opcional)"><Input placeholder="EX: SEM CAPITAL INICIAL" value={subtitle} maxLength={60} onChange={(e) => setSubtitle(e.target.value)} /></Field>
          <Field label="Texto de destaque (opcional)"><Input placeholder="EX: 50K" value={highlight} maxLength={20} onChange={(e) => setHighlight(e.target.value)} /></Field>
          <Field label="Prompt de ajustes">
            <Textarea className="min-h-20" placeholder="Ex: deixa mais agressivo, fundo vermelho, pessoa gritando, contraste extremo..." value={instructions} onChange={(e) => setInstructions(e.target.value)} />
          </Field>
          <Field label="Foto da pessoa (opcional)" hint="PNG transparente recomendado para preservar identidade.">
            <ImageDrop images={person} onChange={setPerson} keepPng />
          </Field>
          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Quantidade</p>
            <div className="flex gap-1">
              {[1, 2, 4].map((n) => (
                <button key={n} onClick={() => setCount(n)} className={cn("h-9 w-12 rounded-xl border text-sm font-medium", count === n ? "border-primary bg-primary text-white" : "border-line")}>{n}</button>
              ))}
            </div>
          </div>
          {runs.busy ? (
            <Button variant="danger" className="w-full" onClick={runs.stop}><Square className="size-3.5" /> Parar depois da atual</Button>
          ) : (
            <Button variant="brand" size="lg" className="w-full" onClick={generate} disabled={!title.trim()}>
              <Sparkles className="size-4" /> Gerar {count} {count === 1 ? "thumbnail" : "thumbnails"}
            </Button>
          )}
          {profile?.role !== "admin" && access.thumbnails?.status === "trial" && (
            <p className="text-center text-xs text-muted">{access.thumbnails.trials_left} {access.thumbnails.trials_left === 1 ? "geração grátis restante" : "gerações grátis restantes"}</p>
          )}
        </Card>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display font-semibold">Thumbnails geradas</p>
            <span className="text-xs text-muted">{done} {done === 1 ? "resultado" : "resultados"}</span>
          </div>
          {runs.items.length === 0 ? (
            <Card className="flex flex-col items-center justify-center py-20 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Sparkles className="size-5" /></span>
              <p className="mt-3 font-display font-semibold">Pronto para gerar</p>
              <p className="text-sm text-muted">Preencha os campos à esquerda e clique em "Gerar".</p>
            </Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {runs.items.map((item) => (
                <ResultCard
                  key={item.key}
                  item={item}
                  aspectClass="aspect-video"
                  label="16:9 · 2K"
                  filePrefix="thumbnail"
                  onOpen={setPreview}
                  onChange={(patch) => runs.update(item.key, patch)}
                  onRemove={() => runs.remove(item.key)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      {previewModal}
    </div>
  );
}
