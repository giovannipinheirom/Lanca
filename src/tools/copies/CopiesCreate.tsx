import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Brain, ChevronLeft, ChevronRight, Compass, Copy as CopyIcon, Layers, Palette, Plus, Sparkles, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { GenerationError, type CopyAngle, type CopyBrief, type CopyResult, type Generation } from "../../lib/types";
import { cn, errorMessage, scrollToTop } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Modal, Spinner, Textarea } from "../../components/ui";
import { LockCard } from "../../components/LockCard";
import { APPROACHES, COPY_TYPES, COPYWRITERS, SIZES, STEP_TITLES, TONES } from "./options";
import { AngleList } from "./AngleList";
import { CopyContent } from "./CopyContent";
import { copyText, plainText } from "./clipboard";
import { useActiveOffer } from "../../state/activeOffer";

const EMPTY_BRIEF: CopyBrief = {
  type: "", tone: "persuasivo", size: "media", media: "", approach: "persuasiva", copywriter: "",
  product: "", avatar: "", pain: "", promise: "", big_idea: "", red_line: "", context: "",
};

const QUICK_FIXES = ["Mais agressivo", "Mais curta", "Mais emocional", "CTA mais forte", "Gancho mais específico"];

function StepBar({ step, maxStep, onGo }: { step: number; maxStep: number; onGo: (n: number) => void }) {
  return (
    <div className="mb-6">
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase">
        <span className="text-primary">Configuração — Passo {step} de 6</span>
        <span className="text-muted">{STEP_TITLES[step - 1]}</span>
      </div>
      <div className="grid grid-cols-6 gap-1">
        {STEP_TITLES.map((t, i) => (
          <button
            key={t}
            type="button"
            title={t}
            disabled={i + 1 > maxStep || i + 1 >= 5}
            onClick={() => onGo(i + 1)}
            className={cn("h-1.5 rounded-full transition disabled:cursor-default", i + 1 <= step ? "bg-primary" : "bg-line")}
          />
        ))}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("rounded-full border px-3.5 py-1.5 text-sm transition", active ? "border-primary bg-primary text-white" : "border-line bg-surface text-muted hover:text-fg")}
    >
      {children}
    </button>
  );
}

function Heading({ title, text }: { title: string; text?: string }) {
  return (
    <div className="mb-5">
      <h2 className="font-display text-2xl font-bold tracking-tight">{title}</h2>
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
    </div>
  );
}

export default function CopiesCreate() {
  const { access, plan, profile, toolById, refresh } = useApp();
  const [model] = useModel("text");
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [brief, setBrief] = useState<CopyBrief>(EMPTY_BRIEF);
  // Aberto de dentro de uma oferta: o briefing já vem com o DNA dela (só preenche o que está vazio)
  const activeOffer = useActiveOffer();
  useEffect(() => {
    if (!activeOffer) return;
    backend.getOffer(activeOffer.id).then((o) => {
      if (!o) return;
      const d = o.dna;
      setBrief((b) => ({
        ...b,
        product: b.product || [o.nome, d.produto].filter(Boolean).join(": "),
        avatar: b.avatar || d.avatar || "",
        pain: b.pain || d.dor || "",
        promise: b.promise || d.promessa || "",
        big_idea: b.big_idea || d.mecanismo || "",
        context: b.context || [d.angulo && `Ângulo: ${d.angulo}`, d.tom && `Tom: ${d.tom}`, d.provas && `Provas reais: ${d.provas}`].filter(Boolean).join(". "),
      }));
    }).catch(() => {});
  }, [activeOffer?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [angles, setAngles] = useState<CopyAngle[]>([]);
  const [seenAngles, setSeenAngles] = useState<string[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [loadingAngles, setLoadingAngles] = useState(false);
  const [writing, setWriting] = useState(false);
  const [versions, setVersions] = useState<Generation[]>([]);
  const [current, setCurrent] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [angleModal, setAngleModal] = useState(false);

  const set = useCallback(<K extends keyof CopyBrief>(k: K, v: CopyBrief[K]) => setBrief((b) => ({ ...b, [k]: v })), []);
  const go = (n: number) => { setStep(n); setMaxStep((m) => Math.max(m, n)); scrollToTop(); };

  const acc = access.copies;
  if (acc?.status === "locked" && versions.length === 0) return <LockCard id="copies" />;

  const type = COPY_TYPES.find((t) => t.id === brief.type);
  const writer = COPYWRITERS.find((c) => c.id === brief.copywriter);
  const briefReady = !!(brief.product.trim() && brief.avatar.trim() && brief.pain.trim() && brief.promise.trim());
  const gen = versions[current];
  const result = gen?.content as CopyResult | undefined;
  const tool = toolById("copies");

  let costNote: ReactNode;
  if (profile?.role === "admin") costNote = "Administrador: sem custo.";
  else if (acc?.status === "trial") costNote = <><strong>{acc.trials_left}</strong> {acc.trials_left === 1 ? "geração grátis restante" : "gerações grátis restantes"}.</>;
  else if (plan?.byok) costNote = "Usa a sua chave de API (sem gastar créditos).";
  else costNote = <>Cada copy custa <strong>{tool?.credit_cost ?? 1}</strong> {tool?.credit_cost === 1 ? "crédito" : "créditos"} · você tem <strong>{profile?.credits ?? 0}</strong>.</>;

  function onError(e: unknown) {
    const msg = errorMessage(e);
    if (e instanceof GenerationError && e.code === "MISSING_USER_KEY") {
      toast.error(msg, { action: { label: "Cadastrar chave", onClick: () => navigate("/configuracoes?aba=api") } });
    } else if (e instanceof GenerationError && (e.code === "NO_CREDITS" || e.code === "TOOL_LOCKED")) {
      toast.error(msg, { action: { label: "Ver planos", onClick: () => navigate("/configuracoes?aba=plano") } });
    } else {
      toast.error(msg);
    }
  }

  async function findAngles(more = false) {
    setLoadingAngles(true);
    if (!more) { setAngles([]); setSelected(null); }
    try {
      const exclude = more ? [...seenAngles] : [];
      const list = await backend.copyAngles({ brief, model, exclude });
      setAngles(list);
      setSeenAngles((s) => [...(more ? s : []), ...list.map((a) => a.title)]);
      const rec = list.findIndex((a) => a.recommended);
      setSelected(rec >= 0 ? rec : 0);
    } catch (e) {
      onError(e);
    } finally {
      setLoadingAngles(false);
    }
  }

  async function write(angle: CopyAngle, previous?: { main: string; feedback: string }) {
    setWriting(true);
    try {
      const g = await backend.writeCopy({ brief, model, angle, previous });
      setVersions((v) => [...v, g]);
      setCurrent(versions.length);
      setFeedback("");
      setAngleModal(false);
      go(6);
      refresh().catch(() => {});
      toast.success(previous ? "Copy refinada" : "Copy pronta");
    } catch (e) {
      onError(e);
    } finally {
      setWriting(false);
    }
  }

  async function toggleSave() {
    if (!gen) return;
    try {
      await backend.updateGeneration(gen.id, { saved: !gen.saved });
      setVersions((v) => v.map((x) => (x.id === gen.id ? { ...x, saved: !x.saved } : x)));
      toast.success(gen.saved ? "Removida da biblioteca" : "Salva na biblioteca");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  function restart() {
    setBrief(EMPTY_BRIEF);
    setAngles([]);
    setSeenAngles([]);
    setSelected(null);
    setVersions([]);
    setCurrent(0);
    setMaxStep(1);
    go(1);
  }

  const back = (n: number) => (
    <button onClick={() => go(n)} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Voltar</button>
  );

  // Passo 1 — tipo de peça
  if (step === 1) {
    return (
      <div className="mx-auto max-w-5xl">
        <StepBar step={1} maxStep={maxStep} onGo={go} />
        <Heading title="O que você quer criar?" text="Cada tipo de peça tem uma estrutura, framework e CTA próprios." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {COPY_TYPES.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => { setBrief((b) => ({ ...b, type: t.id, media: t.media?.[0]?.id ?? "" })); go(2); }}
                className={cn(
                  "flex items-start gap-3 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5",
                  brief.type === t.id ? "border-primary bg-primary/5" : "border-line bg-surface",
                )}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
                <span>
                  <span className="block font-display font-semibold">{t.label}</span>
                  <span className="mt-0.5 block text-xs text-muted">{t.desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Passo 2 — tom, tamanho, mídia e abordagem
  if (step === 2) {
    return (
      <div className="mx-auto max-w-3xl">
        <StepBar step={2} maxStep={maxStep} onGo={go} />
        {back(1)}
        <Heading title="Como você quer essa copy?" text={`${type?.label ?? ""}: escolha o jeito de falar com o seu público.`} />
        <Card className="space-y-6 p-6">
          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Tom da escrita</p>
            <div className="flex flex-wrap gap-2">{TONES.map((t) => <Chip key={t.id} active={brief.tone === t.id} onClick={() => set("tone", t.id)}>{t.label}</Chip>)}</div>
          </div>
          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Tamanho</p>
            <div className="flex flex-wrap gap-2">{SIZES.map((s) => <Chip key={s.id} active={brief.size === s.id} onClick={() => set("size", s.id)}>{s.label}</Chip>)}</div>
            <p className="mt-2 text-xs text-muted">O tamanho se adapta ao tipo de peça escolhido: Curta = versão enxuta, Média = equilibrada, Longa = completa.</p>
          </div>
          {type?.media && (
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Mídia</p>
              <div className="flex flex-wrap gap-2">{type.media.map((m) => <Chip key={m.id} active={brief.media === m.id} onClick={() => set("media", m.id)}>{m.label}</Chip>)}</div>
            </div>
          )}
          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Tipo de abordagem</p>
            <div className="grid gap-3 sm:grid-cols-2">
              {APPROACHES.map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => set("approach", a.id)}
                    className={cn("flex items-start gap-3 rounded-2xl border p-4 text-left transition", brief.approach === a.id ? "border-primary bg-primary/5" : "border-line hover:border-primary/40")}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="size-4" /></span>
                    <span>
                      <span className="block font-semibold">{a.label}</span>
                      <span className="block text-xs text-muted">{a.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </Card>
        <div className="mt-5 flex justify-end">
          <Button onClick={() => go(3)}>Próximo <ArrowRight className="size-4" /></Button>
        </div>
      </div>
    );
  }

  // Passo 3 — briefing
  if (step === 3) {
    return (
      <div className="mx-auto max-w-3xl">
        <StepBar step={3} maxStep={maxStep} onGo={go} />
        {back(2)}
        <Heading title="Briefing" text="Quanto mais específico, melhor a copy. Nada de prova inventada: só use o que for verdade." />
        <Card className="grid gap-4 p-6 md:grid-cols-2">
          <Field label="Produto / serviço *" className="md:col-span-2">
            <Textarea className="min-h-16" placeholder="Ex.: Curso online de emagrecimento para mulheres acima dos 40, 8 semanas, com cardápio e treinos de 20 min em casa" value={brief.product} onChange={(e) => set("product", e.target.value)} />
          </Field>
          <Field label="Avatar (quem é) *">
            <Textarea className="min-h-20" placeholder="Ex.: Mulher de 40 a 55 anos, mãe, trabalha fora, já tentou várias dietas" value={brief.avatar} onChange={(e) => set("avatar", e.target.value)} />
          </Field>
          <Field label="Maior dor / problema *">
            <Textarea className="min-h-20" placeholder="Ex.: Vergonha de ir à praia e de entrar na piscina na frente dos outros" value={brief.pain} onChange={(e) => set("pain", e.target.value)} />
          </Field>
          <Field label="Resultado prometido *" className="md:col-span-2">
            <Input placeholder="Ex.: Perder as primeiras medidas em 30 dias sem academia" value={brief.promise} onChange={(e) => set("promise", e.target.value)} />
          </Field>
          <Field label="Big idea (opcional)" hint="A ideia central que torna a oferta diferente.">
            <Input placeholder="Ex.: O problema não é a dieta, é o horário em que você come" value={brief.big_idea} onChange={(e) => set("big_idea", e.target.value)} />
          </Field>
          <Field label="Red line (opcional)" hint="O que não pode aparecer de jeito nenhum.">
            <Input placeholder="Ex.: Não citar remédios nem prometer quilos exatos" value={brief.red_line} onChange={(e) => set("red_line", e.target.value)} />
          </Field>
          <Field label="Contexto (opcional)" className="md:col-span-2" hint="Preço, bônus, garantia, prazo, depoimentos reais, links...">
            <Textarea className="min-h-20" placeholder="Ex.: R$ 197 ou 12x de R$ 19,70, garantia de 7 dias, bônus: grupo no WhatsApp" value={brief.context} onChange={(e) => set("context", e.target.value)} />
          </Field>
        </Card>
        <div className="mt-5 flex justify-end">
          <Button onClick={() => go(4)} disabled={!briefReady}>Próximo <ArrowRight className="size-4" /></Button>
        </div>
      </div>
    );
  }

  // Passo 4 — copywriter
  if (step === 4) {
    return (
      <div className="mx-auto max-w-5xl">
        <StepBar step={4} maxStep={maxStep} onGo={go} />
        {back(3)}
        <Heading title="Escolha o copywriter" text="Cada copywriter tem um estilo único. A IA segue os critérios e os frameworks dele." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COPYWRITERS.map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.id}
                onClick={() => set("copywriter", c.id)}
                className={cn(
                  "flex flex-col rounded-2xl border p-4 text-left transition hover:border-primary/40",
                  brief.copywriter === c.id ? "border-primary bg-primary/5 ring-4 ring-primary/10" : "border-line bg-surface",
                )}
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand text-white"><Icon className="size-5" /></span>
                <span className="mt-3 font-display font-semibold">{c.name}</span>
                <span className="mt-1 flex-1 text-xs text-muted">{c.desc}</span>
                <span className="mt-3 flex flex-wrap gap-1">{c.tags.map((t) => <Badge key={t}>{t}</Badge>)}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-5 flex justify-end">
          <Button variant="brand" onClick={() => { go(5); findAngles(); }} disabled={!brief.copywriter}>
            <Brain className="size-4" /> Encontrar ângulos
          </Button>
        </div>
      </div>
    );
  }

  // Passo 5 — "A Matriz" traça os ângulos
  if (step === 5) {
    return (
      <div className="mx-auto max-w-4xl">
        <StepBar step={5} maxStep={maxStep} onGo={go} />
        {!writing && back(4)}
        {loadingAngles && angles.length === 0 ? (
          <Card className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-brand text-white"><Brain className="size-6 animate-pulse" /></span>
            <p className="mt-4 font-display text-xl font-bold">A Matriz está trabalhando.</p>
            <p className="mt-1 text-sm text-muted">Sua estratégia está sendo montada antes de virar copy.</p>
            <p className="mt-6 flex items-center gap-2 text-sm"><Spinner className="size-4 text-primary" /> Encontrando os melhores ângulos para essa copy...</p>
            <p className="mt-1 text-[11px] font-semibold tracking-wider text-primary uppercase">No estilo de {writer?.name}</p>
          </Card>
        ) : writing ? (
          <Card className="flex flex-col items-center px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-brand text-white"><Wand2 className="size-6 animate-pulse" /></span>
            <p className="mt-4 font-display text-xl font-bold">Escrevendo sua copy...</p>
            <p className="mt-1 text-sm text-muted">Versão principal, variações A/B e checklist de qualidade.</p>
            <p className="mt-6 flex items-center gap-2 text-sm"><Spinner className="size-4 text-primary" /> Ângulo: {selected !== null ? angles[selected]?.title : ""}</p>
            <p className="mt-1 text-[11px] font-semibold tracking-wider text-primary uppercase">No estilo de {writer?.name}</p>
          </Card>
        ) : angles.length === 0 ? (
          <Card className="flex flex-col items-center px-6 py-14 text-center">
            <p className="font-display font-semibold">Não foi possível traçar os ângulos.</p>
            <Button className="mt-4" onClick={() => findAngles()}>Tentar de novo</Button>
          </Card>
        ) : (
          <>
            <Heading title="Escolha por onde atacar" text="A Matriz traçou direções estratégicas distintas para o seu briefing." />
            <AngleList
              angles={angles}
              selected={selected}
              onSelect={setSelected}
              onMore={() => findAngles(true)}
              onUse={() => selected !== null && write(angles[selected])}
              loadingMore={loadingAngles}
              using={writing}
            />
            <p className="mt-3 text-right text-xs text-muted">{costNote}</p>
          </>
        )}
      </div>
    );
  }

  // Passo 6 — resultado e revisão
  if (!gen || !result) return <div className="flex justify-center py-16"><Spinner /></div>;
  const headlines = result.headlines ?? [];

  return (
    <div className="mx-auto max-w-5xl">
      <StepBar step={6} maxStep={maxStep} onGo={go} />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap gap-1">
            <Badge tone="brand">{result.type_label ?? type?.label}</Badge>
            <Badge>{result.copywriter ?? writer?.name}</Badge>
            {result.angle && <Badge tone="success">{result.angle.title}</Badge>}
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight">{gen.title || "Sua copy"}</h2>
          {versions.length > 1 && (
            <div className="mt-2 flex items-center gap-1 text-xs text-muted">
              <button className="rounded p-0.5 hover:bg-surface-2 disabled:opacity-40" disabled={current === 0} onClick={() => setCurrent(current - 1)} aria-label="Versão anterior"><ChevronLeft className="size-4" /></button>
              Versão {current + 1} de {versions.length}
              <button className="rounded p-0.5 hover:bg-surface-2 disabled:opacity-40" disabled={current === versions.length - 1} onClick={() => setCurrent(current + 1)} aria-label="Próxima versão"><ChevronRight className="size-4" /></button>
              {result.feedback && <span className="ml-1">· pedido: “{result.feedback}”</span>}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => copyText(result.main)}><CopyIcon className="size-3.5" /> Copiar</Button>
          <Button variant="outline" size="sm" onClick={toggleSave}>
            {gen.saved ? <><BookmarkCheck className="size-3.5 text-primary" /> Salva</> : <><Bookmark className="size-3.5" /> Salvar</>}
          </Button>
          <Button variant="outline" size="sm" onClick={() => setAngleModal(true)}><Compass className="size-3.5" /> Mudar ângulo</Button>
          <Button variant="soft" size="sm" onClick={restart}><Plus className="size-3.5" /> Nova copy</Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <CopyContent result={result} />

        <aside className="space-y-4">
          <Card className="space-y-3 p-5">
            <p className="font-display font-semibold">O que você quer melhorar?</p>
            <Textarea className="min-h-20" placeholder="Ex.: mais agressivo, troque o CTA para WhatsApp, abra com uma pergunta..." value={feedback} onChange={(e) => setFeedback(e.target.value)} />
            <div className="flex flex-wrap gap-1.5">
              {QUICK_FIXES.map((q) => (
                <button key={q} onClick={() => setFeedback(q)} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-muted hover:bg-primary/10 hover:text-primary">{q}</button>
              ))}
            </div>
            <Button
              variant="brand"
              className="w-full"
              loading={writing}
              disabled={feedback.trim().length < 3 || !result.angle}
              onClick={() => result.angle && write(result.angle, { main: result.main, feedback: feedback.trim() })}
            >
              <Sparkles className="size-4" /> Refinar copy
            </Button>
            <p className="text-center text-xs text-muted">{costNote}</p>
          </Card>

          {headlines.length > 0 && (
            <Card className="space-y-3 p-5">
              <p className="font-display font-semibold">Levar para</p>
              <p className="text-xs text-muted">Títulos curtos desta copy para usar na arte:</p>
              <ul className="space-y-1.5 text-sm">
                {headlines.map((h, i) => (
                  <li key={i} className="rounded-xl bg-surface-2 px-3 py-2">
                    <span className="block font-medium">{h.headline}</span>
                    <span className="block text-xs text-muted">{h.subheadline}</span>
                  </li>
                ))}
              </ul>
              <Button variant="outline" className="w-full" onClick={() => navigate("/criativos", { state: { copies: headlines } })}>
                <Palette className="size-4" /> Criar criativos com estes títulos
              </Button>
              <Button variant="outline" className="w-full" onClick={() => navigate("/carrosseis", { state: { copy: plainText(result.main), topic: result.brief?.product ?? gen.title } })}>
                <Layers className="size-4" /> Criar carrossel com esta copy
              </Button>
              <p className="text-xs text-muted">Para virar página, use Páginas → Criar com IA → "Puxar uma copy do Robô de Copy".</p>
            </Card>
          )}
        </aside>
      </div>

      <Modal open={angleModal} onClose={() => !writing && setAngleModal(false)} title="Mudar ângulo da copy" wide>
        <p className="mb-4 text-sm text-muted">A Matriz traçou direções estratégicas distintas para o seu briefing. Escolha por onde atacar.</p>
        {angles.length === 0 ? (
          <div className="flex flex-col items-center py-8">
            {loadingAngles ? <Spinner /> : <Button onClick={() => findAngles()}>Encontrar ângulos</Button>}
          </div>
        ) : (
          <AngleList
            angles={angles}
            selected={selected}
            onSelect={setSelected}
            onMore={() => findAngles(true)}
            onUse={() => selected !== null && write(angles[selected])}
            loadingMore={loadingAngles}
            using={writing}
          />
        )}
      </Modal>
    </div>
  );
}
