import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Blend, Bot, Film, Library, PenLine, Plus, Sparkles, Upload, UserRound, Users } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { creditsLabel } from "../../lib/offers";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { inputImageSrc } from "../../lib/images";
import { GenerationError, type Influencer, type InputImage } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Spinner, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";
import { LockCard } from "../../components/LockCard";
import { InfluencerProfile } from "./InfluencerProfile";
import { GENDERS, initialShots, NICHES, PHOTO_STYLES } from "./options";

type View = "home" | "mine" | "ready" | "wizard" | "creating";
type Mode = "upload" | "describe" | "combine";

const FEATURES = [
  ["Etnia e tom de pele", "Ex.: brasileira, pele morena clara"],
  ["Cabelo", "Ex.: castanho, ondulado, na altura dos ombros"],
  ["Olhos", "Ex.: castanhos, amendoados"],
  ["Rosto e traços marcantes", "Ex.: rosto oval, sardas leves, covinhas"],
  ["Corpo", "Ex.: magra, 1,68 m, atlética"],
  ["Estilo de roupa", "Ex.: casual chique, tons neutros"],
] as const;

function Steps({ step }: { step: number }) {
  const labels = ["Como criar?", "Identidade", "Aparência", "Revisão"];
  return (
    <div className="mb-6">
      <p className="mb-2 text-[11px] font-semibold tracking-wider text-primary uppercase">Passo {step} de 4 — {labels[step - 1]}</p>
      <div className="grid grid-cols-4 gap-1">{labels.map((l, i) => <span key={l} className={cn("h-1.5 rounded-full", i < step ? "bg-primary" : "bg-line")} />)}</div>
    </div>
  );
}

function BigCard({ icon, title, text, onClick, badge }: { icon: ReactNode; title: string; text: string; onClick: () => void; badge?: string }) {
  return (
    <button onClick={onClick} className="relative rounded-2xl border border-line bg-surface p-5 text-left transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
      {badge && <Badge tone="brand" className="absolute top-4 right-4">{badge}</Badge>}
      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
      <p className="mt-4 font-display text-lg font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </button>
  );
}

function InfluencerGrid({ items, onOpen, action }: { items: Influencer[]; onOpen: (i: Influencer) => void; action?: (i: Influencer) => ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((i) => (
        <div key={i.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
          <button onClick={() => onOpen(i)} className="block w-full bg-surface-2">
            {i.cover_url ? <img src={i.cover_url} alt={i.name} className="aspect-[4/5] w-full object-cover" /> : <div className="flex aspect-[4/5] items-center justify-center"><UserRound className="size-8 text-muted" /></div>}
          </button>
          <div className="p-3">
            <p className="truncate font-medium">{i.name}</p>
            <p className="truncate text-xs text-muted">{[i.niche, `${i.photos.length} fotos`].filter(Boolean).join(" · ")}</p>
            {action && <div className="mt-2">{action(i)}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function InfluencerCreate() {
  const { access, plan, profile, toolById } = useApp();
  const [textModel] = useModel("text");
  const navigate = useNavigate();

  const [view, setView] = useState<View>("home");
  const [mine, setMine] = useState<Influencer[] | null>(null);
  const [ready, setReady] = useState<Influencer[] | null>(null);
  const [open, setOpen] = useState<{ inf: Influencer; autostart?: { shots: string[]; style: string; product: InputImage | null } } | null>(null);

  const [step, setStep] = useState(1);
  const [mode, setMode] = useState<Mode>("upload");
  const [name, setName] = useState("");
  const [niche, setNiche] = useState("");
  const [bio, setBio] = useState("");
  const [age, setAge] = useState("26");
  const [gender, setGender] = useState("Feminino");
  const [refs, setRefs] = useState<InputImage[]>([]);
  const [features, setFeatures] = useState<string[]>(FEATURES.map(() => ""));
  const [extra, setExtra] = useState("");
  const [style, setStyle] = useState("natural");
  const [count, setCount] = useState(4);
  const [product, setProduct] = useState<InputImage[]>([]);

  const loadMine = useCallback(() => backend.listInfluencers().then(setMine).catch((e) => { toast.error(errorMessage(e)); setMine([]); }), []);
  useEffect(() => { loadMine(); }, [loadMine]);
  useEffect(() => {
    if (view === "ready" && !ready) backend.listPublicInfluencers().then(setReady).catch(() => setReady([]));
  }, [view, ready]);

  const acc = access.influencer;
  const locked = acc?.status === "locked";

  if (open) {
    return (
      <InfluencerProfile
        key={open.inf.id}
        influencer={open.inf}
        autostart={open.autostart}
        onBack={() => { setOpen(null); setView("mine"); loadMine(); }}
        onDeleted={() => { setOpen(null); setView("mine"); loadMine(); }}
      />
    );
  }

  const appearance = [...FEATURES.map(([label], i) => (features[i].trim() ? `${label}: ${features[i].trim()}` : "")), extra.trim()].filter(Boolean).join(". ");
  const perPhoto = toolById("influencer")?.credit_cost ?? 1;
  const costNote = profile?.role === "admin" ? "Administrador: sem custo."
    : acc?.status === "trial" ? `Você tem ${acc.trials_left} ${acc.trials_left === 1 ? "foto grátis" : "fotos grátis"}; o resto pede a liberação da ferramenta.`
      : plan?.byok ? "Usa a sua chave de API (sem gastar créditos)."
        : `${count} fotos × ${creditsLabel(perPhoto)} = ${creditsLabel(count * perPhoto)} · você tem ${profile?.credits ?? 0}.`;

  function canNext() {
    if (step === 2) return name.trim().length > 0;
    if (step === 3) return mode === "describe" ? appearance.length > 10 : refs.length > 0;
    return true;
  }

  async function create() {
    setView("creating");
    try {
      const refUrls = await Promise.all(refs.map((r) => backend.uploadAsset(r, "influencer")));
      const inf = await backend.createInfluencer({
        model: textModel, mode, name: name.trim(), niche, bio, age: Number(age) || null, gender, appearance, refs: refUrls,
      });
      toast.success(`${inf.name} criado! Gerando as primeiras fotos...`);
      setOpen({ inf, autostart: { shots: initialShots(count, product.length > 0), style, product: product[0] ?? null } });
      setStep(1);
      setRefs([]);
      setName("");
      setBio("");
      setFeatures(FEATURES.map(() => ""));
      setExtra("");
      loadMine();
    } catch (e) {
      setView("wizard");
      const msg = errorMessage(e);
      if (e instanceof GenerationError && e.code === "TOOL_LOCKED") toast.error(msg, { action: { label: "Ver planos", onClick: () => navigate("/configuracoes?aba=plano") } });
      else toast.error(msg);
    }
  }

  async function adoptReady(i: Influencer) {
    try {
      const copy = await backend.cloneInfluencer(i.id);
      toast.success(`${copy.name} agora está em Meus influencers`);
      loadMine();
      setOpen({ inf: copy });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  if (view === "creating") {
    return (
      <Card className="mx-auto flex max-w-2xl flex-col items-center px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand text-white"><Bot className="size-6 animate-pulse" /></span>
        <p className="mt-4 font-display text-xl font-bold">Criando o DNA do avatar...</p>
        <p className="mt-1 text-sm text-muted">A IA descreve rosto, cabelo, corpo e estilo para manter sempre a mesma pessoa.</p>
        <p className="mt-6 flex items-center gap-2 text-sm"><Spinner className="size-4 text-primary" /> Em seguida as fotos começam a aparecer.</p>
      </Card>
    );
  }

  if (view === "wizard") {
    if (locked) return <LockCard id="influencer" />;
    return (
      <div className="mx-auto max-w-3xl">
        <button onClick={() => (step === 1 ? setView("home") : setStep(step - 1))} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Voltar</button>
        <Steps step={step} />

        {step === 1 && (
          <>
            <h2 className="font-display text-2xl font-bold">Como criar?</h2>
            <p className="mt-1 text-sm text-muted">Escolha o ponto de partida do seu avatar.</p>
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {([
                ["upload", Upload, "Upload de referência", "Use uma foto base como referência visual."],
                ["describe", PenLine, "Descrever em texto", "Crie do zero descrevendo a aparência."],
                ["combine", Blend, "Combinar referências", "Misture várias fotos para um look único."],
              ] as const).map(([id, Icon, title, text]) => (
                <button key={id} onClick={() => { setMode(id); setStep(2); }} className={cn("rounded-2xl border p-5 text-left transition hover:border-primary/40", mode === id ? "border-primary bg-primary/5" : "border-line bg-surface")}>
                  <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
                  <p className="mt-3 font-display font-semibold">{title}</p>
                  <p className="mt-1 text-sm text-muted">{text}</p>
                </button>
              ))}
            </div>
            <p className="mt-4 text-xs text-muted">Use fotos de pessoas que autorizaram o uso da imagem (ou a sua). O avatar é sempre adulto.</p>
            <p className="mt-2 rounded-xl bg-warning/10 p-3 text-xs text-warning">
              Não crie influencers com rosto ou nome de famosos (atores, personagens, celebridades): as fotos até podem sair, mas o Google recusa gerar <strong>vídeo</strong> com rosto de pessoa real conhecida.
            </p>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="font-display text-2xl font-bold">Identidade</h2>
            <p className="mt-1 text-sm text-muted">Dê personalidade ao seu avatar.</p>
            <Card className="mt-6 grid gap-4 p-6 md:grid-cols-2">
              <Field label="Nome"><Input placeholder="Ex.: Maya Torres" value={name} onChange={(e) => setName(e.target.value)} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Idade"><Input type="number" min={18} max={90} value={age} onChange={(e) => setAge(e.target.value)} /></Field>
                <Field label="Gênero">
                  <select className="h-10 w-full rounded-xl border border-line bg-surface-2 px-3 text-sm" value={gender} onChange={(e) => setGender(e.target.value)}>
                    {GENDERS.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </Field>
              </div>
              <Field label="Nicho" className="md:col-span-2">
                <div className="flex flex-wrap gap-1.5">
                  {NICHES.map((n) => <button key={n} type="button" onClick={() => setNiche(n)} className={cn("rounded-full border px-3 py-1 text-sm", niche === n ? "border-primary bg-primary text-white" : "border-line text-muted hover:text-fg")}>{n}</button>)}
                </div>
              </Field>
              <Field label="Bio curta" className="md:col-span-2">
                <Textarea className="min-h-16" placeholder="Ex.: Mãe de dois, apaixonada por receitas rápidas e vida saudável." value={bio} onChange={(e) => setBio(e.target.value)} />
              </Field>
            </Card>
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="font-display text-2xl font-bold">Aparência</h2>
            <p className="mt-1 text-sm text-muted">{mode === "describe" ? "Descreva como o avatar é. Quanto mais específico, mais consistente." : mode === "combine" ? "Envie de 2 a 4 fotos e diga o que pegar de cada uma." : "Envie uma foto nítida do rosto, de frente e com boa luz."}</p>
            <Card className="mt-6 space-y-4 p-6">
              {mode !== "describe" && (
                <Field label={mode === "combine" ? "Fotos de referência (2 a 4)" : "Foto de referência"}>
                  <ImageDrop images={refs} onChange={setRefs} max={mode === "combine" ? 4 : 1} />
                </Field>
              )}
              {mode === "describe" && (
                <div className="grid gap-3 md:grid-cols-2">
                  {FEATURES.map(([label, ph], i) => (
                    <Field key={label} label={label}>
                      <Input placeholder={ph} value={features[i]} onChange={(e) => setFeatures(features.map((f, j) => (j === i ? e.target.value : f)))} />
                    </Field>
                  ))}
                </div>
              )}
              <Field label={mode === "combine" ? "O que pegar de cada foto" : "Detalhes extras (opcional)"}>
                <Textarea className="min-h-16" placeholder={mode === "combine" ? "Ex.: rosto da foto 1, cabelo da foto 2, estilo da foto 3" : "Ex.: sorriso largo, óculos de armação fina"} value={extra} onChange={(e) => setExtra(e.target.value)} />
              </Field>
            </Card>
          </>
        )}

        {step === 4 && (
          <>
            <h2 className="font-display text-2xl font-bold">Revisão</h2>
            <p className="mt-1 text-sm text-muted">Confira e escolha a sessão de fotos inicial.</p>
            <Card className="mt-6 space-y-5 p-6">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex -space-x-3">
                  {refs.map((r, i) => <img key={i} src={inputImageSrc(r)} alt="" className="size-14 rounded-full border-2 border-surface object-cover" />)}
                  {!refs.length && <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound className="size-6" /></span>}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg font-semibold">{name}</p>
                  <p className="text-sm text-muted">{[niche, age && `${age} anos`, gender].filter(Boolean).join(" · ")}</p>
                  {appearance && <p className="mt-1 line-clamp-2 text-xs text-muted">{appearance}</p>}
                </div>
              </div>
              <Field label="Estilo da sessão">
                <div className="flex flex-wrap gap-1.5">
                  {PHOTO_STYLES.map((s) => <button key={s.id} type="button" onClick={() => setStyle(s.id)} className={cn("rounded-full border px-3 py-1 text-sm", style === s.id ? "border-primary bg-primary text-white" : "border-line text-muted")}>{s.label}</button>)}
                </div>
              </Field>
              <Field label="Fotos iniciais">
                <div className="flex gap-1.5">
                  {[2, 4, 6, 10].map((n) => <button key={n} type="button" onClick={() => setCount(n)} className={cn("h-9 w-12 rounded-xl border text-sm font-medium", count === n ? "border-primary bg-primary text-white" : "border-line")}>{n}</button>)}
                </div>
              </Field>
              <Field label="Produto para aparecer na mão (opcional)"><ImageDrop images={product} onChange={setProduct} keepPng /></Field>
              <p className="text-xs text-muted">{costNote}</p>
            </Card>
          </>
        )}

        {step > 1 && (
          <div className="mt-5 flex justify-end">
            {step < 4
              ? <Button onClick={() => setStep(step + 1)} disabled={!canNext()}>Próximo <ArrowRight className="size-4" /></Button>
              : <Button variant="brand" size="lg" onClick={create}><Sparkles className="size-4" /> Criar influencer</Button>}
          </div>
        )}
      </div>
    );
  }

  if (view === "mine" || view === "ready") {
    const list = view === "mine" ? mine : ready;
    return (
      <div>
        <button onClick={() => setView("home")} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Voltar</button>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{view === "mine" ? "Meus influencers" : "Usar pronto"}</h2>
          {view === "mine" && <Button onClick={() => { setStep(1); setView("wizard"); }}><Plus className="size-4" /> Novo influencer</Button>}
        </div>
        {!list ? <div className="flex justify-center py-12"><Spinner /></div>
          : list.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-muted">
              {view === "mine" ? "Você ainda não criou nenhum influencer." : "A plataforma ainda não publicou influencers prontos."}
            </div>
          ) : view === "mine" ? (
            <InfluencerGrid items={list} onOpen={(i) => setOpen({ inf: i })} />
          ) : (
            <InfluencerGrid items={list} onOpen={adoptReady} action={(i) => <Button size="sm" className="w-full" onClick={() => adoptReady(i)}>Usar este</Button>} />
          )}
      </div>
    );
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-12 text-center">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-pink-500/10 via-transparent to-primary/10" />
        <div className="relative">
          <Badge tone="brand">Novo · Powered by AI</Badge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight md:text-5xl">Crie seu <span className="text-brand">Influencer IA</span></h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted md:text-base">Gere 20+ fotos realistas de um avatar consistente. Use em criativos, carrosséis e vídeos.</p>
          <Button variant="brand" size="lg" className="mt-6" onClick={() => { setStep(1); setView("wizard"); }}><Sparkles className="size-4" /> Criar novo influencer</Button>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <BigCard icon={<Plus className="size-5" />} title="Criar do zero" text="Upload de referência ou descreva a aparência." onClick={() => { setStep(1); setView("wizard"); }} />
        <BigCard icon={<Users className="size-5" />} title="Meus influencers" text="Gerencie e use os seus avatares." badge={mine?.length ? String(mine.length) : undefined} onClick={() => setView("mine")} />
        <BigCard icon={<Library className="size-5" />} title="Usar pronto" text="Avatares prontos da biblioteca da plataforma." onClick={() => setView("ready")} />
        <BigCard icon={<Film className="size-5" />} title="Gerar vídeo" text="Vídeo UGC com IA usando seu influencer." onClick={() => navigate("/videos")} />
      </div>
      {mine && mine.length > 0 && (
        <section className="mt-8">
          <h3 className="mb-3 font-display text-lg font-bold">Recentes</h3>
          <InfluencerGrid items={mine.slice(0, 5)} onOpen={(i) => setOpen({ inf: i })} />
        </section>
      )}
    </div>
  );
}
