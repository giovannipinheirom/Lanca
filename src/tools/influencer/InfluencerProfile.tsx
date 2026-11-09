import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Copy as CopyIcon, Download, Film, Globe, Images, Layers, Palette, Plus, Square, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { creditsLabel } from "../../lib/offers";
import { backend } from "../../lib/backend";
import { downloadFile } from "../../lib/images";
import type { Influencer, InputImage } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, Card, Field, Modal, Select, Spinner, Switch, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";
import { PHOTO_STYLES, SHOTS } from "./options";
import { usePhotoQueue } from "./usePhotoQueue";

export function InfluencerProfile({ influencer: initial, onBack, onDeleted, autostart }: {
  influencer: Influencer;
  onBack: () => void;
  onDeleted: () => void;
  // Sessão inicial logo depois de criar o influencer
  autostart?: { shots: string[]; style: string; product: InputImage | null };
}) {
  const { profile, plan, access, toolById } = useApp();
  const navigate = useNavigate();
  const [inf, setInf] = useState(initial);
  const [filter, setFilter] = useState("todas");
  const [moreOpen, setMoreOpen] = useState(false);
  const [tag, setTag] = useState("rosto");
  const [style, setStyle] = useState("natural");
  const [count, setCount] = useState(2);
  const [instructions, setInstructions] = useState("");
  const [product, setProduct] = useState<InputImage[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);

  const reload = useCallback(() => { backend.getInfluencer(initial.id).then(setInf).catch(() => {}); }, [initial.id]);
  const queue = usePhotoQueue(reload);
  const started = useRef(false);
  useEffect(() => {
    if (!autostart || started.current) return;
    started.current = true;
    queue.run(initial.id, autostart.shots, { style: autostart.style, instructions: "", product: autostart.product });
  }, [autostart, initial.id, queue]);
  const photos = inf.photos.filter((p) => filter === "todas" || p.tag === filter);
  const isAdmin = profile?.role === "admin";
  const cost = isAdmin ? "Administrador: sem custo." : access.influencer?.status === "trial" ? `${access.influencer.trials_left} grátis.` : plan?.byok ? "Usa a sua chave de API." : `${creditsLabel(toolById("influencer")?.credit_cost ?? 1)} por foto.`;

  async function save(patch: Partial<Influencer>) {
    try {
      await backend.updateInfluencer(inf.id, patch);
      setInf((x) => ({ ...x, ...patch }));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function removePhoto(url: string) {
    if (!confirm("Remover esta foto da galeria?")) return;
    const next = inf.photos.filter((p) => p.url !== url);
    await save({ photos: next, cover_url: inf.cover_url === url ? next[0]?.url ?? null : inf.cover_url });
  }

  async function remove() {
    if (!confirm(`Excluir o influencer "${inf.name}"? As fotos continuam na Biblioteca.`)) return;
    try {
      await backend.deleteInfluencer(inf.id);
      onDeleted();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function downloadAll() {
    setZipping(true);
    try {
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      await Promise.all(inf.photos.map(async (p, i) => {
        const blob = await (await fetch(p.url)).blob();
        zip.file(`${String(i + 1).padStart(2, "0")}-${p.tag}.${blob.type.includes("png") ? "png" : "jpg"}`, blob);
      }));
      zip.file("dna-do-avatar.json", JSON.stringify(inf.dna, null, 2));
      const url = URL.createObjectURL(await zip.generateAsync({ type: "blob" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${inf.name.toLowerCase().replace(/[^\w]+/g, "-")}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setZipping(false);
    }
  }

  function generateMore() {
    setMoreOpen(false);
    queue.run(inf.id, Array(count).fill(tag), { style, instructions, product: product[0] ?? null });
  }

  const faces = inf.photos.filter((p) => p.tag === "rosto").map((p) => p.url);
  const uses = [
    { label: "Criativo", icon: Palette, run: () => navigate("/criativos", { state: { peopleUrls: (faces.length ? faces : inf.photos.map((p) => p.url)).slice(0, 3) } }) },
    { label: "Carrossel", icon: Layers, run: () => navigate("/carrosseis", { state: { authorName: inf.name, avatarUrl: inf.cover_url } }) },
    { label: "Vídeo UGC", icon: Film, run: () => navigate("/videos", { state: { influencerId: inf.id } }) },
  ];

  return (
    <div>
      <button onClick={onBack} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Meus influencers</button>

      <Card className="flex flex-wrap items-center gap-5 p-5">
        <div className="size-24 overflow-hidden rounded-2xl bg-surface-2">
          {inf.cover_url ? <img src={inf.cover_url} alt={inf.name} className="size-full object-cover" /> : <div className="flex size-full items-center justify-center"><Spinner /></div>}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-bold">{inf.name}</h2>
          <p className="text-sm text-muted">{[inf.niche, inf.age ? `${inf.age} anos` : "", `${inf.photos.length} fotos`].filter(Boolean).join(" · ")}</p>
          {inf.bio && <p className="mt-1 max-w-xl text-sm">{inf.bio}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="brand" onClick={() => setMoreOpen(true)} disabled={!!queue.progress}><Plus className="size-4" /> Gerar mais</Button>
          {uses.map((u) => <Button key={u.label} variant="outline" onClick={u.run} disabled={!inf.photos.length}><u.icon className="size-4" /> {u.label}</Button>)}
          <Button variant="outline" onClick={downloadAll} loading={zipping} disabled={!inf.photos.length}><Download className="size-4" /> Baixar tudo</Button>
        </div>
      </Card>

      {queue.progress && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <Spinner className="size-4 text-primary" />
          <span className="flex-1">Gerando fotos de {inf.name}... {queue.progress.done} de {queue.progress.total}</span>
          <Button size="sm" variant="danger" onClick={queue.stop}><Square className="size-3.5" /> Parar depois da atual</Button>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <section>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {[{ id: "todas", label: "Todas" }, ...SHOTS].map((s) => (
              <button key={s.id} onClick={() => setFilter(s.id)} className={cn("rounded-full border px-3 py-1 text-sm", filter === s.id ? "border-primary bg-primary text-white" : "border-line text-muted hover:text-fg")}>
                {s.label} {s.id !== "todas" && <span className="opacity-60">({inf.photos.filter((p) => p.tag === s.id).length})</span>}
              </button>
            ))}
          </div>
          {photos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-muted">
              <Images className="mx-auto mb-2 size-6" />
              {inf.photos.length ? "Nenhuma foto deste tipo." : "As fotos aparecem aqui conforme ficam prontas."}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {photos.map((p) => {
                const n = inf.photos.indexOf(p) + 1;
                return (
                  <div key={p.url} className="group relative overflow-hidden rounded-xl border border-line bg-surface-2">
                    <button onClick={() => setPreview(p.url)} className="block w-full"><img src={p.url} alt={`${inf.name} ${n}`} className="aspect-[4/5] w-full object-cover" loading="lazy" /></button>
                    <span className="absolute top-1.5 left-1.5 rounded bg-black/60 px-1.5 text-[10px] font-bold text-white">{n}</span>
                    {inf.cover_url === p.url && <Badge tone="brand" className="absolute top-1.5 right-1.5">Capa</Badge>}
                    <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/70 p-1.5 opacity-0 transition group-hover:opacity-100">
                      <button onClick={() => save({ cover_url: p.url })} className="rounded p-1 text-white hover:bg-white/20" title="Usar como capa"><Star className="size-3.5" /></button>
                      <button onClick={() => downloadFile(p.url, `${inf.name}-${n}.png`)} className="rounded p-1 text-white hover:bg-white/20" title="Baixar"><Download className="size-3.5" /></button>
                      <button onClick={() => removePhoto(p.url)} className="rounded p-1 text-white hover:bg-white/20" title="Remover"><Trash2 className="size-3.5" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <Card className="mt-6 p-5">
            <p className="font-display font-semibold">Usar este influencer em</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {uses.map((u) => (
                <button key={u.label} onClick={u.run} disabled={!inf.photos.length} className="flex items-center gap-3 rounded-xl border border-line p-3 text-left text-sm hover:border-primary/40 disabled:opacity-50">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><u.icon className="size-4" /></span>
                  {u.label}
                </button>
              ))}
            </div>
          </Card>
        </section>

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-display font-semibold">DNA do Avatar</p>
              <Button size="sm" variant="ghost" onClick={() => navigator.clipboard.writeText(JSON.stringify(inf.dna, null, 2)).then(() => toast.success("JSON copiado"))}><CopyIcon className="size-3.5" /> Copiar JSON</Button>
            </div>
            <pre className="scroll-thin max-h-80 overflow-auto rounded-xl bg-surface-2 p-3 text-[11px] leading-relaxed whitespace-pre-wrap">{JSON.stringify(inf.dna, null, 2)}</pre>
            <p className="mt-2 text-xs text-muted">É a "receita" do rosto: vai em todas as fotos e vídeos para manter a mesma pessoa.</p>
          </Card>
          {isAdmin && (
            <Card className="flex items-center gap-3 p-4 text-sm">
              <Globe className="size-4 text-primary" />
              <span className="flex-1">Disponível em "Usar pronto" para todos os clientes</span>
              <Switch checked={inf.public} onChange={(v) => save({ public: v })} label="Publicar influencer pronto" />
            </Card>
          )}
          <Button variant="danger" className="w-full" onClick={remove}><Trash2 className="size-4" /> Excluir influencer</Button>
        </aside>
      </div>

      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Gerar mais fotos"
        footer={<><span className="mr-auto text-xs text-muted">{cost}</span><Button variant="ghost" onClick={() => setMoreOpen(false)}>Cancelar</Button><Button variant="brand" onClick={generateMore}>Gerar {count}</Button></>}
      >
        <div className="space-y-4">
          <Field label="Tipo de foto">
            <div className="flex flex-wrap gap-1.5">
              {SHOTS.map((s) => <button key={s.id} type="button" onClick={() => setTag(s.id)} className={cn("rounded-full border px-3 py-1 text-sm", tag === s.id ? "border-primary bg-primary text-white" : "border-line text-muted")}>{s.label}</button>)}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Estilo"><Select value={style} onChange={(e) => setStyle(e.target.value)}>{PHOTO_STYLES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select></Field>
            <Field label="Quantidade"><Select value={count} onChange={(e) => setCount(Number(e.target.value))}>{[1, 2, 3, 4, 6].map((n) => <option key={n} value={n}>{n}</option>)}</Select></Field>
          </div>
          <Field label="Roupa, cenário ou situação (opcional)">
            <Textarea className="min-h-20" placeholder="Ex.: vestido vermelho, numa praia ao pôr do sol" value={instructions} onChange={(e) => setInstructions(e.target.value)} />
          </Field>
          {tag === "produto" && <Field label="Foto do produto"><ImageDrop images={product} onChange={setProduct} keepPng /></Field>}
        </div>
      </Modal>

      <Modal open={!!preview} onClose={() => setPreview(null)} title={inf.name} wide>
        {preview && <img src={preview} alt="" className="w-full rounded-xl" />}
      </Modal>
    </div>
  );
}
