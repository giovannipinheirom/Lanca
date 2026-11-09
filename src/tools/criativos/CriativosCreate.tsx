import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, Copy as CopyIcon, Grid2x2, Info, Plus, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { creditsLabel } from "../../lib/offers";
import { useModel } from "../../state/models";
import { inputImageSrc, urlToInputImage } from "../../lib/images";
import type { Aspect, CreativeMode, InputImage } from "../../lib/types";
import { cn } from "../../lib/utils";
import { Badge, Button, Card, Input, Spinner, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";
import { LockCard } from "../../components/LockCard";
import type { ToolViewProps } from "../types";
import { CopyMastersModal } from "./CopyMastersModal";
import { BatchView } from "./BatchView";
import { newBatch, useBatch, type CopyPair } from "./useBatch";

const ELEMENTS: { id: string; label: string }[] = [
  { id: "seta", label: "Seta" },
  { id: "selo", label: "Selo de destaque" },
  { id: "estrelas", label: "Estrelas de avaliação" },
  { id: "icones", label: "Ícones 3D" },
  { id: "tipografia3d", label: "Tipografia 3D" },
  { id: "neon", label: "Neon" },
  { id: "bokeh", label: "Fundo desfocado" },
  { id: "cta", label: "Botão de CTA" },
];

const ASPECTS: { id: Aspect; label: string; hint: string }[] = [
  { id: "4:5", label: "4:5", hint: "Feed" },
  { id: "9:16", label: "9:16", hint: "Stories/Reels" },
  { id: "1:1", label: "1:1", hint: "Quadrado" },
];

function Section({ n, title, tag, hint, action, children }: { n: number; title: string; tag?: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-line py-6 first:pt-0 last:border-0">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-primary px-1.5 py-0.5 font-display text-[11px] font-bold text-white">{String(n).padStart(2, "0")}</span>
        <h3 className="font-display font-semibold">{title}</h3>
        {tag && <span className="text-[11px] text-primary">{tag}</span>}
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {hint && <p className="mb-3 text-[11px] font-semibold tracking-wide text-muted uppercase">{hint}</p>}
      {children}
    </section>
  );
}

function StartCard({ icon, title, text, badge, onClick }: { icon: ReactNode; title: string; text: string; badge?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="group relative rounded-2xl border border-line bg-surface p-6 text-left transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
      {badge && <Badge tone="brand" className="absolute top-4 right-4">{badge}</Badge>}
      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
      <p className="mt-4 font-display text-lg font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </button>
  );
}

export default function CriativosCreate({ goTo, pick, setPick }: ToolViewProps) {
  const { access, toolById, plan, profile, refresh } = useApp();
  const [model] = useModel("image");
  const onGenerated = useCallback(() => { refresh().catch(() => {}); }, [refresh]);
  const controls = useBatch(profile?.id ?? "anon", onGenerated);

  // Títulos vindos do Robô de Copy ("Criar criativos com estes títulos") e fotos do Influencer IA
  const navState = useLocation().state as { copies?: CopyPair[]; peopleUrls?: string[] } | null;
  const fromCopies = navState?.copies;
  const peopleUrls = navState?.peopleUrls;

  const [step, setStep] = useState<"start" | "clone" | "form">(fromCopies?.length || peopleUrls?.length ? "form" : "start");
  const [mode, setMode] = useState<CreativeMode>("scratch");
  const [reference, setReference] = useState<InputImage[]>([]);
  const [copies, setCopies] = useState<CopyPair[]>(fromCopies?.length ? fromCopies : [{ headline: "", subheadline: "" }]);
  const [people, setPeople] = useState<InputImage[]>([]);
  const [product, setProduct] = useState<InputImage[]>([]);
  const [logo, setLogo] = useState<InputImage[]>([]);
  const [elements, setElements] = useState<string[]>([]);
  const [aspect, setAspect] = useState<Aspect>("4:5");
  const [perCopy, setPerCopy] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [mastersOpen, setMastersOpen] = useState(false);

  // Fotos do influencer viram as "fotos da pessoa" do criativo
  useEffect(() => {
    if (!peopleUrls?.length) return;
    Promise.all(peopleUrls.slice(0, 4).map(urlToInputImage)).then(setPeople).catch(() => toast.error("Não foi possível carregar as fotos do influencer"));
  }, [peopleUrls]);

  if (!controls.loaded) return <div className="flex justify-center py-16"><Spinner /></div>;
  if (controls.batch) return <BatchView batch={controls.batch} controls={controls} onNew={controls.discard} />;

  const tool = toolById("criativos");
  const acc = access.criativos;
  if (acc?.status === "locked") return <LockCard id="criativos" />;
  const validCopies = copies.filter((c) => c.headline.trim());
  const total = validCopies.length * perCopy;
  const cost = total * (tool?.credit_cost ?? 0);
  const effectiveMode: CreativeMode = pick ? pick.mode : mode;
  const showForm = !!pick || step === "form";

  // Resumo de custo antes de gerar
  let costNote: ReactNode;
  if (profile?.role === "admin") costNote = "Administrador: sem custo.";
  else if (acc?.status === "trial") costNote = <>Você tem <strong>{acc.trials_left}</strong> {acc.trials_left === 1 ? "geração grátis" : "gerações grátis"}{total > acc.trials_left ? "; o restante do lote vai pedir a liberação da ferramenta" : ""}.</>;
  else if (plan?.byok) costNote = "Usa a sua chave de API (sem gastar créditos).";
  else costNote = <>Custo: <strong>{creditsLabel(cost)}</strong> · você tem <strong>{profile?.credits ?? 0}</strong>{cost > (profile?.credits ?? 0) && <span className="text-danger"> (créditos insuficientes)</span>}.</>;

  function generate() {
    if (!validCopies.length) return toast.error("Escreva pelo menos um título");
    if (effectiveMode === "clone" && !reference.length) return toast.error("Envie a imagem de referência");
    controls.start(newBatch({
      mode: effectiveMode,
      model,
      aspect,
      people,
      product: product[0] ?? null,
      logo: logo[0] ?? null,
      reference: effectiveMode === "clone" ? reference[0] : null,
      reference_url: null,
      template_id: pick?.template.id ?? null,
      elements,
      instructions,
    }, validCopies, perCopy));
  }

  function resetStart() {
    setPick(null);
    setReference([]);
    setMode("scratch");
    setStep("start");
  }

  if (!showForm && step === "start") {
    return (
      <div className="mx-auto max-w-4xl">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">— Criativos · IA</p>
        <h2 className="mt-1 font-display text-3xl font-bold tracking-tight md:text-4xl">O que você quer <span className="text-brand">criar</span> hoje?</h2>
        <p className="mt-2 text-sm text-muted">Escolha o ponto de partida e vamos transformar sua ideia em anúncios que vendem.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <StartCard icon={<Grid2x2 className="size-5" />} title="Selecionar modelo" text="Comece a partir de um modelo pronto da nossa biblioteca curada." onClick={() => goTo("modelos")} />
          <StartCard icon={<CopyIcon className="size-5" />} title="Clonar" badge="Recomendado" text="Envie uma referência. A IA clona o estilo e aplica na sua arte." onClick={() => { setMode("clone"); setStep("clone"); }} />
          <StartCard icon={<Sparkles className="size-5" />} title="Criar do zero" text="Só a sua copy e a sua foto. A IA cria a composição." onClick={() => { setMode("scratch"); setStep("form"); }} />
        </div>
      </div>
    );
  }

  if (!showForm && step === "clone") {
    return (
      <div className="mx-auto max-w-2xl text-center">
        <button onClick={resetStart} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Voltar</button>
        <h2 className="font-display text-2xl font-bold">Envie a referência para clonar</h2>
        <p className="mt-1 text-sm text-muted">A IA vai analisar layout, cores, tipografia e estilo da imagem para clonar.</p>
        <div className="mt-6 flex justify-center">
          <ImageDrop images={reference} onChange={(r) => { setReference(r); if (r.length) setStep("form"); }} large />
        </div>
      </div>
    );
  }

  const refSrc = pick ? pick.template.image_url : reference[0] ? inputImageSrc(reference[0]) : null;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
      <Card className="p-6">
        {refSrc && (
          <div className="mb-6 flex items-center gap-4 rounded-2xl bg-surface-2 p-3">
            <img src={refSrc} alt="" className="h-20 w-16 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold tracking-wider text-primary uppercase">
                {effectiveMode === "clone" ? "Clonando referência" : effectiveMode === "remix" ? "Remixando modelo" : "Usando como base"}
              </p>
              <p className="truncate font-medium">{pick ? pick.template.name : "Sua imagem de referência"}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={resetStart}><X className="size-3.5" /> Trocar</Button>
          </div>
        )}
        {!refSrc && (
          <button onClick={resetStart} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Mudar ponto de partida</button>
        )}

        <Section
          n={1}
          title="Copies"
          action={<Button size="sm" variant="primary" onClick={() => setMastersOpen(true)}><Sparkles className="size-3.5" /> Escrever com os 5 Mestres da Copy</Button>}
        >
          <div className="space-y-3">
            {copies.map((c, i) => (
              <div key={i} className="rounded-2xl border border-line p-4">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">Copy {i + 1}</p>
                  {copies.length > 1 && (
                    <button onClick={() => setCopies(copies.filter((_, j) => j !== i))} className="rounded-lg p-1 text-muted hover:text-danger" aria-label="Remover copy"><Trash2 className="size-3.5" /></button>
                  )}
                </div>
                <div className="space-y-2">
                  <Input placeholder="Headline" value={c.headline} maxLength={90} onChange={(e) => setCopies(copies.map((x, j) => (j === i ? { ...x, headline: e.target.value } : x)))} />
                  <Input placeholder="Sub-headline" value={c.subheadline} maxLength={140} onChange={(e) => setCopies(copies.map((x, j) => (j === i ? { ...x, subheadline: e.target.value } : x)))} />
                </div>
              </div>
            ))}
          </div>
          {copies.length < 10 && (
            <button onClick={() => setCopies([...copies, { headline: "", subheadline: "" }])} className="mt-3 flex items-center gap-1 text-sm text-primary hover:underline">
              <Plus className="size-4" /> Adicionar copy
            </button>
          )}
        </Section>

        <Section n={2} title="Foto(s) da Pessoa" tag="rosto fiel" hint="Envie 1 ou mais fotos da pessoa. A IA vai usar o rosto fiel em todos os layouts gerados, integrando com luz e sombra do contexto. Sem foto aqui, a IA pode criar um personagem fictício.">
          <ImageDrop images={people} onChange={setPeople} max={4} />
        </Section>

        <Section n={3} title="Produto / Asset & Logo">
          <div className="flex flex-wrap gap-8">
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Produto / Asset (opcional)</p>
              <ImageDrop images={product} onChange={setProduct} keepPng />
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Logo</p>
              <ImageDrop images={logo} onChange={setLogo} keepPng />
            </div>
          </div>
        </Section>

        <Section n={4} title="Elementos opcionais">
          <div className="flex flex-wrap gap-2">
            {ELEMENTS.map((el) => {
              const on = elements.includes(el.id);
              return (
                <button
                  key={el.id}
                  onClick={() => setElements(on ? elements.filter((x) => x !== el.id) : [...elements, el.id])}
                  className={cn("rounded-full border px-3 py-1.5 text-sm transition", on ? "border-primary bg-primary/10 text-primary" : "border-line text-muted hover:text-fg")}
                >
                  {el.label}
                </button>
              );
            })}
          </div>
          <Textarea className="mt-3 min-h-16" placeholder="Pedido adicional (opcional). Ex.: fundo escuro com detalhes em dourado" value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        </Section>

        <Section n={5} title="Formato e quantidade">
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Formato</p>
              <div className="flex gap-2">
                {ASPECTS.map((a) => (
                  <button key={a.id} onClick={() => setAspect(a.id)} className={cn("rounded-xl border px-3 py-2 text-left text-sm", aspect === a.id ? "border-primary bg-primary/10 text-primary" : "border-line")}>
                    <span className="block font-semibold">{a.label}</span>
                    <span className="text-[11px] text-muted">{a.hint}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Variações por copy</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 6].map((n) => (
                  <button key={n} onClick={() => setPerCopy(n)} className={cn("size-10 rounded-xl border text-sm font-medium", perCopy === n ? "border-primary bg-primary text-white" : "border-line")}>{n}</button>
                ))}
              </div>
            </div>
          </div>
        </Section>
      </Card>

      <div className="xl:sticky xl:top-24 xl:self-start">
        <Card className="p-5">
          <p className="font-display font-semibold">Resumo</p>
          <ul className="mt-3 space-y-1.5 text-sm text-muted">
            <li>{validCopies.length} {validCopies.length === 1 ? "copy" : "copies"} × {perCopy} {perCopy === 1 ? "variação" : "variações"}</li>
            <li>Formato {aspect}</li>
            <li>{people.length ? `${people.length} foto(s) da pessoa` : "Personagem criado pela IA"}</li>
          </ul>
          <p className="mt-3 flex gap-2 rounded-xl bg-surface-2 p-3 text-xs text-muted"><Info className="size-4 shrink-0" /><span>{costNote}</span></p>
          {plan?.byok && <Link to="/configuracoes?aba=api" className="mt-2 block text-xs text-primary hover:underline">Conferir minhas chaves de API</Link>}
          <Button variant="brand" size="lg" className="mt-4 w-full" disabled={total === 0} onClick={generate}>
            <Wand2 className="size-4" /> Gerar {total || ""} {total === 1 ? "criativo" : "criativos"}
          </Button>
        </Card>
      </div>

      <CopyMastersModal
        open={mastersOpen}
        onClose={() => setMastersOpen(false)}
        onUse={(list) => {
          const kept = copies.filter((c) => c.headline.trim() || c.subheadline.trim());
          setCopies([...kept, ...list].slice(0, 10));
          toast.success(`${list.length} ${list.length === 1 ? "copy adicionada" : "copies adicionadas"}`);
        }}
      />
    </div>
  );
}
