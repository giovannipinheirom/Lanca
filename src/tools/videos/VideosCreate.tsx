import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Download, Film, Plus, RefreshCw, Sparkles, Trash2, UserRound, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { creditsLabel } from "../../lib/offers";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { downloadFile } from "../../lib/images";
import { GenerationError, type Generation, type Influencer, type InputImage, type VideoRequest, type VideoStatus } from "../../lib/types";
import { cn, errorMessage, formatDateTime } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Select, Spinner, Tabs, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";
import { LockCard } from "../../components/LockCard";
import { EMOTIONS, LANGUAGES, MODES, STEPS, STYLES, VOICES } from "./options";

type Params = Omit<VideoRequest, "model" | "op" | "parent_id" | "instruction">;
const DEFAULTS: Params = {
  mode: "texto", description: "", style: "hiperrealista", aspect: "9:16", resolution: "720p", script: "", language: "pt-BR",
  emotion: "neutro", voice: "", ambience: "", image: null, influencer_id: null,
};
const POLL_MS = 5000;
const MAX_POLL_ERRORS = 6; // ~30 s de falhas seguidas de rede
const MAX_WAIT_MS = 10 * 60 * 1000;
const EXPECTED_S = 60; // tempo típico, só para a barra de progresso

const content = (g: Generation) => (g.content ?? {}) as Record<string, unknown> & { status?: string; summary?: string; title?: string; demo?: boolean; params?: Params; prompt?: string };

function Player({ g, className }: { g: Generation; className?: string }) {
  const c = content(g);
  const vertical = (c.params?.aspect ?? "9:16") === "9:16";
  if (g.file_url) return <video src={g.file_url} controls playsInline className={cn("w-full rounded-2xl bg-black", vertical ? "aspect-[9/16]" : "aspect-video", className)} />;
  return (
    <div className={cn("flex w-full flex-col items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-zinc-900 to-zinc-700 p-6 text-center text-white", vertical ? "aspect-[9/16]" : "aspect-video", className)}>
      {c.demo ? (
        <>
          <Film className="size-8 opacity-70" />
          <p className="text-sm font-semibold">Prévia de demonstração</p>
          <p className="text-xs opacity-70">Conecte o Supabase para gerar o vídeo de verdade.</p>
        </>
      ) : (
        <><Spinner className="text-white" /><p className="text-xs opacity-80">Gerando...</p></>
      )}
    </div>
  );
}

export default function VideosCreate() {
  const { access, plan, profile, toolById, refresh } = useApp();
  const [videoModel] = useModel("video");
  const [textModel] = useModel("text");
  const navigate = useNavigate();
  const location = useLocation();
  const fromInfluencer = (location.state as { influencerId?: string } | null)?.influencerId ?? null;

  const [view, setView] = useState<"wizard" | "progress" | "result">("wizard");
  const [step, setStep] = useState(fromInfluencer ? 2 : 1);
  const [maxStep, setMaxStep] = useState(fromInfluencer ? 2 : 1);
  const [p, setP] = useState<Params>(fromInfluencer ? { ...DEFAULTS, mode: "influencer", style: "ugc", influencer_id: fromInfluencer } : DEFAULTS);
  const [image, setImage] = useState<InputImage[]>([]);
  const [scenes, setScenes] = useState<string[]>(["", ""]);
  const [influencers, setInfluencers] = useState<Influencer[]>([]);
  const [writing, setWriting] = useState(false);
  const [starting, setStarting] = useState(false);
  const startLock = useRef(false);
  const [current, setCurrent] = useState<Generation | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [sceneInfo, setSceneInfo] = useState<{ i: number; n: number } | null>(null);
  const [history, setHistory] = useState<Generation[]>([]);
  const [tab, setTab] = useState<"info" | "refinar" | "estender" | "variar">("info");
  const [instruction, setInstruction] = useState("");
  const polling = useRef(new Set<string>());
  const mounted = useRef(true);

  const set = <K extends keyof Params>(k: K, v: Params[K]) => setP((x) => ({ ...x, [k]: v }));
  const go = (n: number) => { setStep(n); setMaxStep((m) => Math.max(m, n)); };

  const loadHistory = useCallback(() => backend.listMyGenerations({ tool: "videos", limit: 30 }).then(setHistory).catch(() => {}), []);

  useEffect(() => {
    mounted.current = true;
    loadHistory();
    backend.listInfluencers().then(setInfluencers).catch(() => {});
    return () => { mounted.current = false; };
  }, [loadHistory]);

  useEffect(() => {
    if (view !== "progress") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [view]);

  // Consulta o andamento até ficar pronto (ou falhar). Devolve a geração pronta.
  // Erros de rede passageiros são tolerados; se a consulta falhar várias vezes seguidas (ou passar do tempo
  // máximo), a tela para de esperar e o vídeo continua em "Seus vídeos" para conferir depois.
  const waitFor = useCallback(async (g: Generation): Promise<Generation | null> => {
    if (content(g).status === "done") return g;
    polling.current.add(g.id);
    const started = Date.now();
    let errors = 0;
    try {
      while (mounted.current) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        let st: VideoStatus;
        try {
          st = await backend.videoStatus(g.id);
          errors = 0;
        } catch {
          errors += 1;
          if (errors >= MAX_POLL_ERRORS) {
            toast.error("Não consegui consultar o andamento do vídeo. Ele continua em \"Seus vídeos\"; abra de novo daqui a pouco.");
            return null;
          }
          continue;
        }
        if (st.status === "done" && st.generation) return st.generation;
        if (st.status === "failed") {
          toast.error(st.error ?? "O vídeo não pôde ser gerado. Os créditos foram devolvidos.", { duration: 12000 });
          return null;
        }
        if (Date.now() - started > MAX_WAIT_MS) {
          toast("O vídeo está demorando mais que o normal. Ele continua sendo feito e aparece em \"Seus vídeos\".");
          return null;
        }
      }
      return null;
    } finally {
      polling.current.delete(g.id);
      refresh().catch(() => {});
    }
  }, [refresh]);

  // Vídeos que ficaram gerando (ex.: a aba foi fechada) terminam em segundo plano
  useEffect(() => {
    history.filter((g) => content(g).status === "processing" && !polling.current.has(g.id) && g.id !== current?.id).forEach((g) => {
      waitFor(g).then(() => loadHistory());
    });
  }, [history, waitFor, loadHistory, current?.id]);

  const acc = access.videos;
  if (acc?.status === "locked" && !current) return <LockCard id="videos" />;

  const tool = toolById("videos");
  const costNote = profile?.role === "admin" ? "Administrador: sem custo."
    : acc?.status === "trial" ? `Você tem ${acc.trials_left} ${acc.trials_left === 1 ? "vídeo grátis" : "vídeos grátis"}.`
      : plan?.byok ? "Usa a sua chave de API do Google (sem gastar créditos)."
        : `Cada clipe de 8 s custa ${creditsLabel(tool?.credit_cost ?? 1)} · você tem ${profile?.credits ?? 0}.`;

  function onError(e: unknown) {
    const msg = errorMessage(e);
    if (msg === "ALREADY_STARTING") return;
    if (e instanceof GenerationError && e.code === "MISSING_USER_KEY") toast.error(msg, { action: { label: "Cadastrar chave", onClick: () => navigate("/configuracoes?aba=api") } });
    else if (e instanceof GenerationError && (e.code === "NO_CREDITS" || e.code === "TOOL_LOCKED")) toast.error(msg, { action: { label: "Ver planos", onClick: () => navigate("/configuracoes?aba=plano") } });
    else toast.error(msg);
  }

  async function run(req: VideoRequest, label?: { i: number; n: number }) {
    // Trava contra clique duplo: iniciar leva alguns segundos (o servidor baixa as fotos de referência).
    // A ref trava na hora; o estado só serve para mostrar "Iniciando..." no botão.
    if (startLock.current) throw new Error("ALREADY_STARTING");
    startLock.current = true;
    setStarting(true);
    let g: Generation;
    try {
      g = await backend.startVideo(req);
    } finally {
      startLock.current = false;
      setStarting(false);
    }
    setCurrent(g);
    setStartedAt(Date.now());
    setSceneInfo(label ?? null);
    setView("progress");
    loadHistory();
    return waitFor(g);
  }

  async function generate() {
    if (startLock.current) return;
    const base: VideoRequest = { ...p, model: videoModel, op: "new", image: p.mode === "imagem" ? image[0] ?? null : null };
    try {
      if (p.mode === "storyboard") {
        const list = [p.description, ...scenes].map((s) => s.trim()).filter(Boolean);
        let last = await run({ ...base, description: list[0] }, { i: 1, n: list.length });
        for (let i = 1; last && i < list.length; i++) {
          last = await run({ ...base, op: "extend", parent_id: last.id, instruction: list[i] }, { i: i + 1, n: list.length });
        }
        finish(last);
      } else {
        finish(await run(base));
      }
    } catch (e) {
      onError(e);
      setView(current ? "result" : "wizard");
    }
  }

  async function followUp(op: "refine" | "extend" | "vary") {
    if (!current || startLock.current) return;
    if (op !== "vary" && instruction.trim().length < 3) return toast.error(op === "refine" ? "Diga o que mudar" : "Diga o que acontece na continuação");
    try {
      finish(await run({ ...p, model: videoModel, op, parent_id: current.id, instruction: instruction.trim(), image: null }));
      setInstruction("");
    } catch (e) {
      onError(e);
      setView("result");
    }
  }

  function finish(g: Generation | null) {
    setSceneInfo(null);
    loadHistory();
    if (g) {
      setCurrent(g);
      setTab("info");
      setView("result");
      toast.success("Vídeo pronto!");
    } else {
      setCurrent(null);
      setView("wizard");
    }
  }

  async function writeScript() {
    if (p.description.trim().length < 5) return toast.error("Descreva o vídeo no passo Conteúdo");
    setWriting(true);
    try {
      set("script", await backend.videoScript({ model: textModel, description: p.description, language: p.language, emotion: p.emotion }));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setWriting(false);
    }
  }

  async function hide(g: Generation) {
    if (!confirm("Excluir este vídeo?")) return;
    await backend.updateGeneration(g.id, { hidden: true }).catch(() => {});
    if (current?.id === g.id) { setCurrent(null); setView("wizard"); }
    loadHistory();
  }

  function openVideo(g: Generation) {
    const c = content(g);
    if (c.params) setP({ ...DEFAULTS, ...c.params, image: null });
    setCurrent(g);
    setTab("info");
    setView(c.status === "processing" ? "progress" : "result");
    if (c.status === "processing") {
      setStartedAt(new Date(String(c.started_at ?? g.created_at)).getTime());
      waitFor(g).then(finish);
    }
  }

  const contentOk = p.mode === "imagem" ? image.length > 0 && p.description.trim().length >= 5
    : p.mode === "influencer" ? !!p.influencer_id && p.description.trim().length >= 5
      : p.description.trim().length >= 5;

  const historyGrid = history.length > 0 && (
    <section className="mt-10">
      <h3 className="mb-3 flex items-center gap-2 font-display font-semibold"><Film className="size-4 text-primary" /> Seus vídeos</h3>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {history.map((g) => {
          const c = content(g);
          return (
            <div key={g.id} className="group overflow-hidden rounded-2xl border border-line bg-surface">
              <button onClick={() => openVideo(g)} className="relative block w-full bg-black">
                {g.file_url ? <video src={g.file_url} muted playsInline preload="metadata" className="aspect-[9/16] w-full object-cover" />
                  : <div className="flex aspect-[9/16] items-center justify-center text-white/70">{c.status === "processing" ? <Spinner className="text-white" /> : <Film className="size-6" />}</div>}
                {c.status === "processing" && <Badge tone="warning" className="absolute top-2 left-2">Gerando</Badge>}
              </button>
              <div className="flex items-center gap-1 p-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{c.title || g.title}</p>
                  <p className="text-[11px] text-muted">{formatDateTime(g.created_at)}</p>
                </div>
                <button onClick={() => hide(g)} className="rounded p-1 text-muted opacity-0 group-hover:opacity-100 hover:text-danger" aria-label="Excluir"><Trash2 className="size-3.5" /></button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );

  if (view === "progress") {
    const elapsed = Math.round((now - startedAt) / 1000);
    const pct = Math.min(95, Math.round((elapsed / EXPECTED_S) * 100));
    return (
      <div className="mx-auto max-w-2xl">
        <Card className="px-6 py-12 text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-brand text-white"><Wand2 className="size-6 animate-pulse" /></span>
          <p className="mt-4 font-display text-xl font-bold">Criando seu vídeo{sceneInfo ? ` — cena ${sceneInfo.i} de ${sceneInfo.n}` : ""}</p>
          <p className="mt-1 text-sm text-muted">{elapsed < 5 ? "Iniciando..." : "Gerando imagem, movimento e áudio."} Você pode sair desta tela: o vídeo continua sendo feito e aparece em "Seus vídeos".</p>
          <div className="mx-auto mt-6 max-w-sm">
            <div className="flex justify-between text-xs text-muted"><span>Progresso</span><span>{elapsed}s</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} /></div>
          </div>
          <p className="mt-6 rounded-xl bg-primary/5 p-3 text-xs text-muted">O Gemini Omni gera áudio nativo: sons ambientes, música e até diálogos com sincronia labial.</p>
        </Card>
        {historyGrid}
      </div>
    );
  }

  if (view === "result" && current) {
    const c = content(current);
    const prm = c.params ?? p;
    return (
      <div>
        <button onClick={() => { setView("wizard"); setCurrent(null); }} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Novo vídeo</button>
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <div>
            <Player g={current} />
            <div className="mt-3 flex gap-2">
              <Button className="flex-1" variant="brand" disabled={!current.file_url} onClick={() => current.file_url && downloadFile(current.file_url, `video-${current.id.slice(0, 8)}.mp4`)}><Download className="size-4" /> Baixar</Button>
              <Button variant="outline" onClick={() => { setView("wizard"); setCurrent(null); }}><Plus className="size-4" /> Novo</Button>
            </div>
          </div>
          <Card className="p-5">
            <h2 className="font-display text-xl font-bold">{c.title || current.title || "Seu vídeo"}</h2>
            <p className="mt-1 text-sm text-muted">{c.summary}</p>
            <Tabs className="mt-4" value={tab} onChange={setTab} items={[{ value: "info", label: "Info" }, { value: "refinar", label: "Refinar" }, { value: "estender", label: "Estender" }, { value: "variar", label: "Variar" }]} />
            <div className="mt-4">
              {tab === "info" && (
                <dl className="space-y-2 text-sm">
                  {([
                    ["Modo", MODES.find((m) => m.id === prm.mode)?.label],
                    ["Estilo", STYLES.find((s) => s.id === prm.style)?.label],
                    ["Formato", `${prm.aspect} · ${prm.resolution}`],
                    ["Roteiro", prm.script || "Sem fala"],
                    ["Voz", VOICES.find((v) => v.id === prm.voice)?.name ?? "Automática"],
                    ["Emoção", EMOTIONS.find((e) => e.id === prm.emotion)?.label],
                    ["Cena", prm.description],
                  ] as [string, ReactNode][]).map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[90px_1fr] gap-2"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
                  ))}
                  {c.prompt && <details className="pt-2 text-xs text-muted"><summary className="cursor-pointer text-primary">Prompt enviado à IA</summary><pre className="mt-2 whitespace-pre-wrap">{c.prompt}</pre></details>}
                </dl>
              )}
              {(tab === "refinar" || tab === "estender") && (
                <div className="space-y-3">
                  <p className="text-sm text-muted">{tab === "refinar" ? "Diga o que mudar neste vídeo (gera uma nova versão)." : "Diga o que acontece nos próximos ~8 segundos (continua do último quadro)."}</p>
                  <Textarea className="min-h-24" placeholder={tab === "refinar" ? "Ex.: deixe a luz mais quente e faça ela sorrir no final" : "Ex.: ela vira para a câmera e mostra o produto de perto"} value={instruction} onChange={(e) => setInstruction(e.target.value)} />
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-muted">{costNote}</p>
                    <Button variant="brand" loading={starting} onClick={() => followUp(tab === "refinar" ? "refine" : "extend")}><Sparkles className="size-4" /> {tab === "refinar" ? "Refinar" : "Estender"}</Button>
                  </div>
                </div>
              )}
              {tab === "variar" && (
                <div className="space-y-3">
                  <p className="text-sm text-muted">Gera outra versão com as mesmas escolhas (cena, estilo, roteiro e voz).</p>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs text-muted">{costNote}</p>
                    <Button variant="brand" loading={starting} onClick={() => followUp("vary")}><RefreshCw className="size-4" /> Gerar variação</Button>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
        {historyGrid}
      </div>
    );
  }

  const selectedInf = influencers.find((i) => i.id === p.influencer_id);

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">— Vídeos · IA</p>
        <h2 className="mt-1 font-display text-3xl font-bold tracking-tight">Gerar vídeo com IA</h2>
        <p className="mt-1 text-sm text-muted">Powered by Gemini Omni Flash · vídeo de 8 s com áudio nativo.</p>
      </div>

      <div className="mb-6 grid grid-cols-6 gap-1">
        {STEPS.map((s, i) => (
          <button key={s} disabled={i + 1 > maxStep} onClick={() => setStep(i + 1)} className="text-left disabled:cursor-default">
            <span className={cn("block h-1.5 rounded-full", i + 1 <= step ? "bg-primary" : "bg-line")} />
            <span className={cn("mt-1.5 block truncate text-[11px] font-medium", i + 1 === step ? "text-primary" : "text-muted")}>{s}</span>
          </button>
        ))}
      </div>

      {step === 1 && (
        <>
          <h3 className="mb-4 font-display text-xl font-bold">Como você quer criar?</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MODES.map((m) => (
              <button key={m.id} onClick={() => { setP((x) => ({ ...x, mode: m.id, style: m.id === "ugc" ? "ugc" : x.style })); go(2); }} className={cn("rounded-2xl border p-5 text-left transition hover:border-primary/40", p.mode === m.id ? "border-primary bg-primary/5" : "border-line bg-surface")}>
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><m.icon className="size-5" /></span>
                <p className="mt-3 font-display font-semibold">{m.label}</p>
                <p className="mt-1 text-sm text-muted">{m.desc}</p>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 2 && (
        <Card className="space-y-5 p-6">
          <h3 className="font-display text-xl font-bold">Conteúdo</h3>
          {(p.mode === "influencer" || p.mode === "ugc") && (
            <Field
              label={p.mode === "influencer" ? "Influencer" : "Influencer (opcional)"}
              hint="Influencers com rosto de pessoa famosa (atores, personagens) são recusados pelo Google no vídeo."
            >
              {influencers.length === 0 ? (
                <button onClick={() => navigate("/influencer")} className="flex items-center gap-2 rounded-xl border border-dashed border-line px-4 py-3 text-sm text-muted hover:text-primary"><UserRound className="size-4" /> Crie um influencer primeiro</button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {influencers.map((i) => (
                    <button key={i.id} type="button" onClick={() => set("influencer_id", p.influencer_id === i.id ? null : i.id)} className={cn("flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm", p.influencer_id === i.id ? "border-primary bg-primary/10 text-primary" : "border-line")}>
                      {i.cover_url ? <img src={i.cover_url} alt="" className="size-7 rounded-full object-cover" /> : <UserRound className="size-7 rounded-full bg-surface-2 p-1" />}
                      {i.name}
                    </button>
                  ))}
                </div>
              )}
            </Field>
          )}
          {p.mode === "imagem" && <Field label="Imagem para animar"><ImageDrop images={image} onChange={setImage} large label="Envie a foto que vai virar vídeo" /></Field>}
          <Field label={p.mode === "storyboard" ? "Cena 1" : p.mode === "imagem" ? "O que deve acontecer na imagem" : "Descreva o vídeo"}>
            <Textarea
              className="min-h-24"
              placeholder={p.mode === "ugc" || p.mode === "influencer" ? `Ex.: ${selectedInf?.name ?? "Ela"} grava um vídeo selfie na cozinha mostrando o creme e falando como usa de manhã` : "Ex.: Uma mulher sorrindo, tomando café numa varanda ao amanhecer, câmera se aproximando devagar"}
              value={p.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </Field>
          {p.mode === "storyboard" && (
            <div className="space-y-3">
              {scenes.map((s, i) => (
                <Field key={i} label={`Cena ${i + 2} (continua a anterior)`}>
                  <div className="flex gap-2">
                    <Input value={s} placeholder="Ex.: ela abre a porta e sai para a rua" onChange={(e) => setScenes(scenes.map((x, j) => (j === i ? e.target.value : x)))} />
                    {scenes.length > 1 && <Button variant="ghost" onClick={() => setScenes(scenes.filter((_, j) => j !== i))} aria-label="Remover cena"><Trash2 className="size-4" /></Button>}
                  </div>
                </Field>
              ))}
              {scenes.length < 4 && <Button size="sm" variant="outline" onClick={() => setScenes([...scenes, ""])}><Plus className="size-3.5" /> Adicionar cena</Button>}
              <p className="text-xs text-muted">Cada cena gera um clipe de ~8 s que continua o anterior (cada cena conta como 1 vídeo).</p>
            </div>
          )}
          <div className="flex justify-end"><Button onClick={() => go(3)} disabled={!contentOk}>Próximo <ArrowRight className="size-4" /></Button></div>
        </Card>
      )}

      {step === 3 && (
        <Card className="space-y-5 p-6">
          <h3 className="font-display text-xl font-bold">Estilo visual</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STYLES.map((s) => (
              <button key={s.id} onClick={() => set("style", s.id)} className={cn("rounded-2xl border p-4 text-left transition", p.style === s.id ? "border-primary bg-primary/5 ring-4 ring-primary/10" : "border-line hover:border-primary/40")}>
                <p className="font-semibold">{s.label}</p>
                <p className="mt-1 text-xs text-muted">{s.desc}</p>
              </button>
            ))}
          </div>
          <div className="flex justify-end"><Button onClick={() => go(4)}>Próximo <ArrowRight className="size-4" /></Button></div>
        </Card>
      )}

      {step === 4 && (
        <Card className="space-y-5 p-6">
          <h3 className="font-display text-xl font-bold">Formato</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {([["9:16", "Vertical 9:16", "Reels, TikTok, Shorts, Stories"], ["16:9", "Horizontal 16:9", "YouTube, anúncios em tela cheia"]] as const).map(([id, label, desc]) => (
              <button key={id} onClick={() => set("aspect", id)} className={cn("flex items-center gap-4 rounded-2xl border p-4 text-left", p.aspect === id ? "border-primary bg-primary/5" : "border-line")}>
                <span className={cn("shrink-0 rounded-md border-2 border-current", id === "9:16" ? "h-12 w-7" : "h-7 w-12", p.aspect === id ? "text-primary" : "text-muted")} />
                <span><span className="block font-semibold">{label}</span><span className="block text-xs text-muted">{desc}</span></span>
              </button>
            ))}
          </div>
          <Field label="Resolução">
            <div className="flex gap-1.5">
              {(["720p", "1080p"] as const).map((r) => <button key={r} onClick={() => set("resolution", r)} className={cn("h-9 rounded-xl border px-4 text-sm font-medium", p.resolution === r ? "border-primary bg-primary text-white" : "border-line")}>{r}</button>)}
            </div>
          </Field>
          <p className="text-xs text-muted">Duração: 1 clipe de ~8 segundos. Para mais tempo, use "Estender" no resultado ou o modo Storyboard.</p>
          <div className="flex justify-end"><Button onClick={() => go(5)}>Próximo <ArrowRight className="size-4" /></Button></div>
        </Card>
      )}

      {step === 5 && (
        <Card className="space-y-5 p-6">
          <h3 className="font-display text-xl font-bold">Voz & Som</h3>
          <Field label="Roteiro (fala)" hint={<span className={cn(p.script.length > 160 && "text-warning")}>{p.script.length}/160 caracteres — cabe em ~8 s de fala. Deixe vazio para vídeo sem fala.</span>}>
            <div className="space-y-2">
              <Textarea className="min-h-20" maxLength={300} placeholder="Ex.: Gente, descobri o jeito mais fácil de deixar a pele hidratada o dia todo!" value={p.script} onChange={(e) => set("script", e.target.value)} />
              <Button size="sm" variant="soft" onClick={writeScript} loading={writing}><Sparkles className="size-3.5" /> Gerar com IA</Button>
            </div>
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Idioma"><Select value={p.language} onChange={(e) => set("language", e.target.value)}>{LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</Select></Field>
            <Field label="Som ambiente / música (opcional)"><Input placeholder="Ex.: música lo-fi suave, barulho de café" value={p.ambience} onChange={(e) => set("ambience", e.target.value)} /></Field>
          </div>
          <Field label="Emoção">
            <div className="flex flex-wrap gap-1.5">
              {EMOTIONS.map((e) => <button key={e.id} type="button" onClick={() => set("emotion", e.id)} className={cn("rounded-full border px-3 py-1 text-sm", p.emotion === e.id ? "border-primary bg-primary text-white" : "border-line text-muted")}>{e.label}</button>)}
            </div>
          </Field>
          <Field label="Voz">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {VOICES.map((v) => (
                <button key={v.id} type="button" onClick={() => set("voice", p.voice === v.id ? "" : v.id)} className={cn("rounded-xl border p-3 text-left", p.voice === v.id ? "border-primary bg-primary/5" : "border-line hover:border-primary/40")}>
                  <span className="block font-semibold">{v.name}</span>
                  <span className="block text-[11px] text-muted">{v.desc}</span>
                </button>
              ))}
            </div>
          </Field>
          <p className="text-xs text-muted">A voz é criada junto com o vídeo, a partir da descrição escolhida (a IA não clona vozes reais).</p>
          <div className="flex justify-end"><Button onClick={() => go(6)}>Próximo <ArrowRight className="size-4" /></Button></div>
        </Card>
      )}

      {step === 6 && (
        <Card className="space-y-5 p-6">
          <h3 className="font-display text-xl font-bold">Revisar</h3>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            {([
              ["Modo", MODES.find((m) => m.id === p.mode)?.label],
              ["Influencer", selectedInf?.name ?? "—"],
              ["Estilo", STYLES.find((s) => s.id === p.style)?.label],
              ["Formato", `${p.aspect} · ${p.resolution} · 8 s${p.mode === "storyboard" ? ` × ${[p.description, ...scenes].filter((s) => s.trim()).length} cenas` : ""}`],
              ["Voz", p.script ? `${VOICES.find((v) => v.id === p.voice)?.name ?? "Automática"} · ${EMOTIONS.find((e) => e.id === p.emotion)?.label}` : "Sem fala"],
              ["Idioma", LANGUAGES.find((l) => l.id === p.language)?.label],
            ] as [string, ReactNode][]).map(([k, v]) => (
              <div key={k} className="rounded-xl bg-surface-2 px-3 py-2"><dt className="text-[11px] text-muted uppercase">{k}</dt><dd className="font-medium">{v}</dd></div>
            ))}
          </dl>
          <div className="rounded-xl bg-surface-2 px-3 py-2 text-sm"><p className="text-[11px] text-muted uppercase">Cena</p><p>{p.description}</p>{p.script && <p className="mt-1 text-muted">Fala: “{p.script}”</p>}</div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-xs text-muted">{costNote}</p>
            <Button variant="brand" size="lg" onClick={generate} loading={starting} disabled={!contentOk}><Wand2 className="size-4" /> {starting ? "Iniciando..." : "Gerar vídeo"}</Button>
          </div>
        </Card>
      )}

      {historyGrid}
    </div>
  );
}
