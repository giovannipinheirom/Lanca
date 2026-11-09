import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Copy as CopyIcon, FilePlus2, Layers, MoreVertical, PenLine, Sparkles, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { creditsLabel } from "../../lib/offers";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { GenerationError, type Carousel, type CarouselFormat, type CarouselKind, type CopyResult, type Generation, type InputImage } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Button, Card, Field, Input, Select, Spinner, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";
import { LockCard } from "../../components/LockCard";
import type { ToolViewProps } from "../types";
import { plainText } from "../copies/clipboard";
import { urlToInputImage } from "../../lib/images";
import { timeAgo } from "../paginas/pageDoc";
import { SlideView } from "./SlideView";
import { CarouselEditor } from "./CarouselEditor";
import { blankSlides, buildSlides, emptyData, SLIDE_TEMPLATES, TEMPLATES } from "./templates";

const TONES = ["Inspirador", "Direto", "Educativo", "Polêmico", "Divertido", "Storytelling"];

const GOALS = [
  { id: "aula", label: "Aula / módulo de curso" },
  { id: "webinar", label: "Webinar" },
  { id: "vsl", label: "VSL em slides" },
  { id: "vendas", label: "Apresentação de vendas" },
  { id: "palestra", label: "Palestra" },
  { id: "conteudo", label: "Conteúdo para redes / YouTube" },
];

// O mesmo motor atende Carrosséis (Fase 6) e Slides (Fase 8)
const CONFIG = {
  carrossel: {
    tool: "carrosseis" as const,
    templates: TEMPLATES,
    defaultTemplate: "storytelling",
    format: "4:5" as CarouselFormat,
    counts: [3, 4, 5, 6, 7, 8, 9, 10, 12],
    defaultCount: 7,
    newLabel: "Novo carrossel",
    listTitle: "Meus carrosséis",
    empty: 'Nenhum carrossel ainda. Clique em "Novo carrossel".',
    eyebrow: "— Fábrica de Carrosséis",
    headline: <>Carrosséis que <span className="text-brand">educam</span> e convertem</>,
    pitch: "A IA escreve o roteiro slide a slide no template escolhido. Você ajusta tudo no editor e exporta em PNG.",
    formIntro: "Escolha o template, conte o tema e a IA escreve slide a slide. Depois é só ajustar no editor.",
    topicLabel: "Tema do carrossel",
    topicPh: "Ex.: Por que Thomas Edison nunca desistiu — e o que isso ensina sobre vender",
    materialLabel: "Copy ou conteúdo base (opcional)",
    materialPh: "Opcional: a IA transforma esse texto em slides.",
    ctaLabel: "CTA do último slide",
    ctaPh: 'Ex.: comente "QUERO" para receber o guia',
    generating: ["Montando seu carrossel...", "Roteiro slide a slide, layout do template e legenda.", "Leva uns 20 segundos."],
    created: "Carrossel criado!",
    gradient: "from-emerald-500/10",
  },
  slides: {
    tool: "slides" as const,
    templates: SLIDE_TEMPLATES,
    defaultTemplate: "dopamina",
    format: "16:9" as CarouselFormat,
    counts: [6, 8, 10, 12, 15, 20, 25, 30],
    defaultCount: 10,
    newLabel: "Nova apresentação",
    listTitle: "Minhas apresentações",
    empty: 'Nenhuma apresentação ainda. Clique em "Nova apresentação".',
    eyebrow: "— Slides Dopaminérgicos",
    headline: <>Telas que <span className="text-brand">prendem os olhos</span> até o último slide</>,
    pitch: "Transforme conteúdos, aulas, webinars e apresentações em slides com IA — com notas do que falar em cada tela. Apresente em tela cheia ou exporte em PDF.",
    formIntro: "Cole o roteiro, a transcrição ou os tópicos e a IA monta os slides com as notas do apresentador.",
    topicLabel: "Tema da apresentação",
    topicPh: "Ex.: Como montar sua primeira oferta digital em 7 dias",
    materialLabel: "Material base (opcional)",
    materialPh: "Cole aqui o roteiro da aula, a transcrição de um vídeo, a copy ou uma lista de tópicos.",
    ctaLabel: "Chamada final",
    ctaPh: "Ex.: Acesse o link e garanta sua vaga",
    generating: ["Montando sua apresentação...", "Slides, ritmo e notas do apresentador.", "Leva de 20 a 40 segundos."],
    created: "Apresentação criada!",
    gradient: "from-indigo-500/10",
  },
};

export default function CarrosseisCreate({ pick, setPick, kind = "carrossel" }: ToolViewProps & { kind?: CarouselKind }) {
  const cfg = CONFIG[kind];
  const isSlides = kind === "slides";
  const { access, plan, profile, toolById, refresh } = useApp();
  const [model] = useModel("text");
  const navigate = useNavigate();
  const location = useLocation();
  // Copy vinda do Robô de Copy ("Criar carrossel com esta copy") ou influencer ("Usar em Carrossel")
  const fromCopy = (location.state as { copy?: string; topic?: string; authorName?: string; avatarUrl?: string } | null) ?? null;

  const [list, setList] = useState<Carousel[] | null>(null);
  const [editing, setEditing] = useState<Carousel | null>(null);
  const [view, setView] = useState<"home" | "form" | "generating">(fromCopy?.copy || fromCopy?.authorName ? "form" : "home");
  const [template, setTemplate] = useState(cfg.defaultTemplate);
  const [topic, setTopic] = useState(fromCopy?.topic ?? "");
  const [copy, setCopy] = useState(fromCopy?.copy ?? "");
  const [count, setCount] = useState(cfg.defaultCount);
  const [tone, setTone] = useState("");
  const [goal, setGoal] = useState("aula");
  const [cta, setCta] = useState("");
  const [authorName, setAuthorName] = useState(fromCopy?.authorName ?? profile?.full_name ?? "");
  const [handle, setHandle] = useState("");
  const [avatar, setAvatar] = useState<InputImage[]>([]);
  const [copies, setCopies] = useState<Generation[]>([]);
  const [menu, setMenu] = useState<string | null>(null);

  const load = useCallback(() => backend.listCarousels(kind).then(setList).catch((e) => { toast.error(errorMessage(e)); setList([]); }), [kind]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { backend.listMyGenerations({ tool: "copies", limit: 30 }).then(setCopies).catch(() => {}); }, []);
  useEffect(() => {
    if (fromCopy?.avatarUrl) urlToInputImage(fromCopy.avatarUrl).then((im) => setAvatar([im])).catch(() => {});
  }, [fromCopy?.avatarUrl]);

  // Template escolhido na aba Templates
  useEffect(() => {
    if (!pick || pick.template.tool_id !== cfg.tool) return;
    setTemplate(pick.template.id);
    setView("form");
    setPick(null);
  }, [pick, setPick, cfg.tool]);

  const acc = access[cfg.tool];
  const locked = acc?.status === "locked";
  const tool = toolById(cfg.tool);

  if (editing) return <CarouselEditor carousel={editing} onClose={() => { setEditing(null); load(); }} />;

  let costNote: ReactNode;
  if (profile?.role === "admin") costNote = "Administrador: sem custo.";
  else if (acc?.status === "trial") costNote = <>Você tem <strong>{acc.trials_left}</strong> {acc.trials_left === 1 ? "geração grátis" : "gerações grátis"}.</>;
  else if (plan?.byok) costNote = "Usa a sua chave de API (sem gastar créditos).";
  else costNote = <>Custo do roteiro: <strong>{creditsLabel(tool?.credit_cost ?? 1)}</strong> · você tem <strong>{profile?.credits ?? 0}</strong>.</>;

  async function authorData() {
    const avatarUrl = avatar[0] ? await backend.uploadAsset(avatar[0], "carrosseis") : null;
    const h = handle.trim().replace(/^@/, "");
    // Nos slides o selo do autor começa escondido (liga no editor)
    return { ...emptyData(authorName.trim(), h), author: { name: authorName.trim(), handle: h, avatar: avatarUrl, show: !isSlides } };
  }

  async function open(c: Omit<Carousel, "id" | "user_id" | "created_at" | "updated_at" | "kind">) {
    const created = await backend.createCarousel({ ...c, kind });
    setList((l) => [created, ...(l ?? [])]);
    setEditing(created);
    setView("home");
  }

  async function generate() {
    if (!topic.trim() && !copy.trim()) return toast.error("Escreva o tema ou cole o conteúdo base");
    setView("generating");
    try {
      const [script, data] = await Promise.all([
        backend.carouselScript({ kind, model, topic, copy, template, count, tone, cta, author: authorName, goal }),
        authorData(),
      ]);
      await open({ name: script.title || topic.slice(0, 60) || cfg.newLabel, template, format: cfg.format, data: { ...data, slides: buildSlides(template, script) }, caption: script.caption });
      refresh().catch(() => {});
      toast.success(cfg.created);
    } catch (e) {
      setView("form");
      const msg = errorMessage(e);
      if (e instanceof GenerationError && e.code === "MISSING_USER_KEY") toast.error(msg, { action: { label: "Cadastrar chave", onClick: () => navigate("/configuracoes?aba=api") } });
      else if (e instanceof GenerationError && (e.code === "NO_CREDITS" || e.code === "TOOL_LOCKED")) toast.error(msg, { action: { label: "Ver planos", onClick: () => navigate("/configuracoes?aba=plano") } });
      else toast.error(msg);
    }
  }

  async function blank() {
    try {
      const data = await authorData();
      await open({ name: cfg.newLabel, template, format: cfg.format, data: { ...data, slides: blankSlides(template, kind) }, caption: "" });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function duplicate(c: Carousel) {
    try {
      const created = await backend.createCarousel({ kind, name: `${c.name} (cópia)`, template: c.template, format: c.format, data: c.data, caption: c.caption });
      setList((l) => [created, ...(l ?? [])]);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function remove(c: Carousel) {
    if (!confirm(`Excluir "${c.name}"?`)) return;
    try {
      await backend.deleteCarousel(c.id);
      setList((l) => l?.filter((x) => x.id !== c.id) ?? null);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  function applyCopy(id: string) {
    const r = copies.find((c) => c.id === id)?.content as CopyResult | undefined;
    if (!r?.main) return;
    setCopy(plainText(r.main));
    if (!topic) setTopic(r.brief?.product ?? "");
  }

  const thumbW = isSlides ? 300 : 240;

  if (view === "generating") {
    return (
      <Card className="mx-auto flex max-w-2xl flex-col items-center px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand text-white"><Wand2 className="size-6 animate-pulse" /></span>
        <p className="mt-4 font-display text-xl font-bold">{cfg.generating[0]}</p>
        <p className="mt-1 text-sm text-muted">{cfg.generating[1]}</p>
        <p className="mt-6 flex items-center gap-2 text-sm"><Spinner className="size-4 text-primary" /> {cfg.generating[2]}</p>
      </Card>
    );
  }

  if (view === "form") {
    if (locked) return <LockCard id={cfg.tool} />;
    return (
      <div className="mx-auto max-w-4xl">
        <button onClick={() => setView("home")} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Voltar</button>
        <h2 className="font-display text-2xl font-bold">{cfg.newLabel}</h2>
        <p className="mt-1 text-sm text-muted">{cfg.formIntro}</p>

        <p className="mt-6 mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Template</p>
        <div className={cn("grid gap-3", isSlides ? "grid-cols-2 md:grid-cols-3 lg:grid-cols-5" : "grid-cols-2 md:grid-cols-5")}>
          {cfg.templates.map((t) => (
            <button
              key={t.id}
              onClick={() => setTemplate(t.id)}
              className={cn("overflow-hidden rounded-2xl border text-left transition", template === t.id ? "border-primary ring-4 ring-primary/15" : "border-line hover:border-primary/40")}
            >
              <SlideView slide={buildSlides(t.id, { title: "", caption: "", slides: [{ role: "capa", title: t.name, body: "", alt: "" }] })[0]} data={emptyData("Seu Nome", "seuperfil")} format={cfg.format} width={160} />
              <p className="truncate px-2 py-1.5 text-xs font-medium">{t.name}</p>
            </button>
          ))}
        </div>

        <Card className="mt-6 space-y-5 p-6">
          <Field label={cfg.topicLabel}>
            <Input placeholder={cfg.topicPh} value={topic} onChange={(e) => setTopic(e.target.value)} />
          </Field>
          <Field
            label={cfg.materialLabel}
            hint={copies.length > 0 ? (
              <Select className="mt-1 h-8 text-xs" value="" onChange={(e) => applyCopy(e.target.value)}>
                <option value="">Puxar uma copy do Robô de Copy...</option>
                {copies.map((c) => <option key={c.id} value={c.id}>{c.title || "Copy"}</option>)}
              </Select>
            ) : "Cole um texto, roteiro ou copy para virar slides."}
          >
            <Textarea className={isSlides ? "min-h-40" : "min-h-24"} value={copy} onChange={(e) => setCopy(e.target.value)} placeholder={cfg.materialPh} />
          </Field>
          <div className={cn("grid gap-4", isSlides ? "md:grid-cols-4" : "md:grid-cols-3")}>
            {isSlides && (
              <Field label="Objetivo">
                <Select value={goal} onChange={(e) => setGoal(e.target.value)}>{GOALS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</Select>
              </Field>
            )}
            <Field label="Quantidade de slides">
              <Select value={count} onChange={(e) => setCount(Number(e.target.value))}>
                {cfg.counts.map((n) => <option key={n} value={n}>{n} slides</option>)}
              </Select>
            </Field>
            <Field label="Tom">
              <Select value={tone} onChange={(e) => setTone(e.target.value)}>
                <option value="">Automático</option>
                {TONES.map((t) => <option key={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label={cfg.ctaLabel}>
              <Input placeholder={cfg.ctaPh} value={cta} onChange={(e) => setCta(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 md:grid-cols-[auto_1fr_1fr]">
            <Field label={isSlides ? "Foto do apresentador (opcional)" : "Foto do autor"}><ImageDrop images={avatar} onChange={setAvatar} /></Field>
            <Field label={isSlides ? "Nome do apresentador" : "Nome no selo"}><Input placeholder="Ex.: Lucas Melo" value={authorName} onChange={(e) => setAuthorName(e.target.value)} /></Field>
            <Field label="@ do Instagram"><Input placeholder="@seuperfil" value={handle} onChange={(e) => setHandle(e.target.value)} /></Field>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-xs text-muted">{costNote}</p>
            <div className="flex gap-2">
              <Button variant="outline" onClick={blank}><FilePlus2 className="size-4" /> Começar em branco</Button>
              <Button variant="brand" onClick={generate}><Wand2 className="size-4" /> Criar com IA</Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-12 text-center">
        <div className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br via-transparent to-primary/10", cfg.gradient)} />
        <div className="relative">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">{cfg.eyebrow}</p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-tight md:text-5xl">{cfg.headline}</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted md:text-base">{cfg.pitch}</p>
          <Button variant="brand" size="lg" className="mt-6" onClick={() => setView("form")}><Sparkles className="size-4" /> {cfg.newLabel}</Button>
        </div>
      </div>

      <section className="mt-8">
        <h3 className="mb-3 font-display text-lg font-bold">{cfg.listTitle}</h3>
        {!list ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">{cfg.empty}</div>
        ) : (
          <div className={cn("grid gap-4", isSlides ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5")}>
            {list.map((c) => (
              <div key={c.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <button onClick={() => setEditing(c)} className="flex w-full justify-center bg-surface-2" aria-label={`Abrir ${c.name}`}>
                  {c.data.slides[0] ? <SlideView slide={c.data.slides[0]} data={c.data} format={c.format} width={thumbW} /> : <div className="aspect-[4/5]" />}
                </button>
                <div className="flex items-center gap-1 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="flex items-center gap-1 text-xs text-muted"><Layers className="size-3" /> {c.data.slides.length} · {timeAgo(c.updated_at)}</p>
                  </div>
                  <div className="relative">
                    <button onClick={() => setMenu(menu === c.id ? null : c.id)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Mais opções"><MoreVertical className="size-4" /></button>
                    {menu === c.id && (
                      <div className="absolute right-0 bottom-9 z-10 w-36 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-xl" onMouseLeave={() => setMenu(null)}>
                        {[
                          { label: "Editar", icon: PenLine, run: () => setEditing(c) },
                          { label: "Duplicar", icon: CopyIcon, run: () => duplicate(c) },
                          { label: "Excluir", icon: Trash2, run: () => remove(c), danger: true },
                        ].map((it) => (
                          <button key={it.label} onClick={() => { setMenu(null); it.run(); }} className={cn("flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface-2", it.danger && "text-danger")}>
                            <it.icon className="size-3.5" /> {it.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
