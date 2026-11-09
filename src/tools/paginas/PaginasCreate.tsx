import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, Code2, Copy as CopyIcon, Download, FileUp, Globe, LayoutTemplate, Link2, MoreVertical, PenLine, Sparkles, Trash2, Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { creditsLabel } from "../../lib/offers";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { GenerationError, type CopyResult, type Generation, type InputImage, type Page, type PageBrief, type PageRequest } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Modal, Select, Spinner, Tabs, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";
import { LockCard } from "../../components/LockCard";
import type { ToolViewProps } from "../types";
import { plainText } from "../copies/clipboard";
import { PageThumb } from "./PageFrame";
import { PageEditor } from "./PageEditor";
import { downloadHtml, ensureSections, setTitle, timeAgo } from "./pageDoc";

type View = "home" | "start" | "form" | "generating";
type Mode = PageRequest["mode"];

const STYLES = [
  { id: "escuro", label: "Moderno escuro" },
  { id: "claro", label: "Clean claro" },
  { id: "premium", label: "Premium" },
  { id: "vibrante", label: "Vibrante" },
  { id: "minimalista", label: "Minimalista" },
];

const EMPTY_BRIEF: PageBrief = { name: "", about: "", copy: "", checkout_url: "", style: "escuro", color: "" };

function StartCard({ icon, title, text, onClick }: { icon: ReactNode; title: string; text: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="rounded-2xl border border-line bg-surface p-6 text-left transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5">
      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">{icon}</span>
      <p className="mt-4 font-display text-lg font-semibold">{title}</p>
      <p className="mt-1 text-sm text-muted">{text}</p>
    </button>
  );
}

function ImportModal({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: (name: string, html: string) => Promise<void> }) {
  const [tab, setTab] = useState<"arquivo" | "colar">("arquivo");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function readFile(file: File) {
    if (file.size > 700_000) return toast.error("Arquivo muito grande (máximo 700 KB)");
    setCode(await file.text());
    if (!name) setName(file.name.replace(/\.html?$/i, ""));
  }

  async function submit() {
    if (!/<[a-z!]/i.test(code)) return toast.error("Isso não parece HTML");
    setBusy(true);
    try {
      await onImport(name.trim() || "Página importada", code);
      setCode("");
      setName("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Importar HTML"
      wide
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={submit} loading={busy} disabled={!code.trim()}>Importar</Button></>}
    >
      <div className="space-y-4">
        <Tabs value={tab} onChange={setTab} items={[{ value: "arquivo", label: "Enviar arquivo" }, { value: "colar", label: "Colar código" }]} />
        {tab === "arquivo" ? (
          <label className="flex h-36 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line text-sm text-muted hover:border-primary/50 hover:text-primary">
            <FileUp className="size-6" />
            {code ? "Arquivo carregado — clique para trocar" : "Clique para escolher um arquivo .html"}
            <input type="file" accept=".html,.htm,text/html" className="hidden" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0])} />
          </label>
        ) : (
          <Textarea className="min-h-48 font-mono text-xs" placeholder="<!doctype html>..." value={code} onChange={(e) => setCode(e.target.value)} />
        )}
        <Field label="Nome da página"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Página do lançamento" /></Field>
        <p className="text-xs text-muted">O código roda isolado na prévia. Cada bloco do &lt;body&gt; vira uma seção no editor.</p>
      </div>
    </Modal>
  );
}

export default function PaginasCreate({ goTo, pick, setPick }: ToolViewProps) {
  const { access, plan, profile, toolById, refresh } = useApp();
  const [model] = useModel("text");
  const navigate = useNavigate();

  const [pages, setPages] = useState<Page[] | null>(null);
  const [editing, setEditing] = useState<Page | null>(null);
  const [view, setView] = useState<View>("home");
  const [mode, setMode] = useState<Mode>("zero");
  const [template, setTemplate] = useState<{ name: string; html: string } | null>(null);
  const [brief, setBrief] = useState<PageBrief>(EMPTY_BRIEF);
  const [prompt, setPrompt] = useState("");
  const [refImage, setRefImage] = useState<InputImage[]>([]);
  const [refUrl, setRefUrl] = useState("");
  const [assets, setAssets] = useState<InputImage[]>([]);
  const [copies, setCopies] = useState<Generation[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);

  const load = useCallback(() => backend.listPages().then(setPages).catch((e) => { toast.error(errorMessage(e)); setPages([]); }), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    backend.listMyGenerations({ tool: "copies", limit: 30 }).then(setCopies).catch(() => {});
  }, []);

  const openNew = useCallback(async (name: string, html: string) => {
    try {
      const page = await backend.createPage({ name, html: setTitle(ensureSections(html), name) });
      setPages((list) => [page, ...(list ?? [])]);
      setEditing(page);
      setView("home");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }, []);

  // Template escolhido na aba Modelos: "Usar este" abre o editor; "Remixar" vai para o formulário da IA
  useEffect(() => {
    if (!pick || pick.template.tool_id !== "paginas") return;
    const html = pick.template.html ?? "";
    if (pick.mode === "base") openNew(pick.template.name, html);
    else {
      setTemplate({ name: pick.template.name, html });
      setMode("remix");
      setView("form");
    }
    setPick(null);
  }, [pick, setPick, openNew]);

  const set = <K extends keyof PageBrief>(k: K, v: PageBrief[K]) => setBrief((b) => ({ ...b, [k]: v }));
  const acc = access.paginas;
  const locked = acc?.status === "locked";
  const tool = toolById("paginas");

  if (editing) {
    return (
      <PageEditor
        page={editing}
        onClose={() => { setEditing(null); load(); }}
        onDuplicate={(p) => openNew(`${p.name} (cópia)`, p.html)}
      />
    );
  }

  let costNote: ReactNode;
  if (profile?.role === "admin") costNote = "Administrador: sem custo.";
  else if (acc?.status === "trial") costNote = <>Você tem <strong>{acc.trials_left}</strong> {acc.trials_left === 1 ? "página grátis" : "páginas grátis"}.</>;
  else if (plan?.byok) costNote = "Usa a sua chave de API (sem gastar créditos).";
  else costNote = <>Custo: <strong>{creditsLabel(tool?.credit_cost ?? 1)}</strong> · você tem <strong>{profile?.credits ?? 0}</strong>.</>;

  async function generate() {
    if (!brief.about.trim() && !brief.copy.trim() && !prompt.trim()) return toast.error("Conte sobre o que é a página (produto, oferta ou copy)");
    if (mode === "clone" && !refImage.length && !refUrl.trim()) return toast.error("Envie um print ou cole o link da página de referência");
    setView("generating");
    try {
      const assetUrls = await Promise.all(assets.map((a) => backend.uploadAsset(a, "paginas")));
      const page = await backend.generatePage({
        mode,
        model,
        brief,
        prompt,
        image: mode === "clone" ? refImage[0] ?? null : null,
        reference_url: mode === "clone" && refUrl.trim() ? refUrl.trim() : null,
        template_html: mode === "remix" ? template?.html ?? null : null,
        assets: assetUrls,
      });
      toast.success("Página criada!");
      refresh().catch(() => {});
      setBrief(EMPTY_BRIEF);
      setPrompt("");
      setRefImage([]);
      setRefUrl("");
      setAssets([]);
      setPages((list) => [page, ...(list ?? [])]);
      setEditing(page);
      setView("home");
    } catch (e) {
      setView("form");
      const msg = errorMessage(e);
      if (e instanceof GenerationError && e.code === "MISSING_USER_KEY") toast.error(msg, { action: { label: "Cadastrar chave", onClick: () => navigate("/configuracoes?aba=api") } });
      else if (e instanceof GenerationError && (e.code === "NO_CREDITS" || e.code === "TOOL_LOCKED")) toast.error(msg, { action: { label: "Ver planos", onClick: () => navigate("/configuracoes?aba=plano") } });
      else toast.error(msg);
    }
  }

  async function remove(p: Page) {
    if (!confirm(`Excluir a página "${p.name}"? ${p.published ? "O link publicado para de funcionar." : ""}`)) return;
    try {
      await backend.deletePage(p.id);
      setPages((list) => list?.filter((x) => x.id !== p.id) ?? null);
      toast.success("Página excluída");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  function applyCopy(id: string) {
    const g = copies.find((c) => c.id === id);
    const r = g?.content as CopyResult | undefined;
    if (!r?.main) return;
    setBrief((b) => ({
      ...b,
      copy: plainText(r.main),
      about: b.about || [r.brief?.product, r.brief?.promise].filter(Boolean).join(" — "),
      name: b.name || g?.title || "",
    }));
    toast.success("Copy aplicada");
  }

  if (view === "generating") {
    return (
      <Card className="mx-auto flex max-w-2xl flex-col items-center px-6 py-16 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-brand text-white"><Wand2 className="size-6 animate-pulse" /></span>
        <p className="mt-4 font-display text-xl font-bold">Arquitetando sua página...</p>
        <p className="mt-1 text-sm text-muted">Estrutura, copy e design de cada seção. Costuma levar de 40 segundos a 1 minuto e meio.</p>
        <p className="mt-6 flex items-center gap-2 text-sm"><Spinner className="size-4 text-primary" /> Não feche esta aba.</p>
      </Card>
    );
  }

  if (view === "start") {
    return (
      <div className="mx-auto max-w-4xl">
        <button onClick={() => setView("home")} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Voltar</button>
        <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">— Páginas · IA</p>
        <h2 className="mt-1 font-display text-3xl font-bold tracking-tight">Como você quer criar sua página?</h2>
        <p className="mt-2 text-sm text-muted">Escolha o ponto de partida.</p>
        {locked ? (
          <div className="mt-8"><LockCard id="paginas" /></div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <StartCard icon={<LayoutTemplate className="size-5" />} title="Usar template" text="Da biblioteca de templates prontos, ou importe um HTML externo." onClick={() => goTo("modelos")} />
            <StartCard icon={<CopyIcon className="size-5" />} title="Clonar" text="Envie um print ou o link de uma página de referência. A IA lê o design e remixa com a sua copy." onClick={() => { setMode("clone"); setView("form"); }} />
            <StartCard icon={<Sparkles className="size-5" />} title="Do zero" text="Descreva tudo num prompt aberto. Anexe imagens e cole links ou trechos de HTML." onClick={() => { setMode("zero"); setView("form"); }} />
          </div>
        )}
      </div>
    );
  }

  if (view === "form") {
    if (locked) return <LockCard id="paginas" />;
    return (
      <div className="mx-auto max-w-3xl">
        <button onClick={() => setView("start")} className="mb-4 flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="size-3.5" /> Mudar ponto de partida</button>
        <h2 className="font-display text-2xl font-bold">
          {mode === "remix" ? `Remixar "${template?.name}"` : mode === "clone" ? "Clonar uma página" : "Criar do zero"}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {mode === "remix" ? "A IA mantém o design do template e escreve tudo para o seu produto." : mode === "clone" ? "A IA lê o design da referência e recria com o seu conteúdo (sem copiar textos nem marcas)." : "Quanto mais detalhes, melhor a página."}
        </p>
        <Card className="mt-6 space-y-5 p-6">
          {mode === "clone" && (
            <div className="space-y-3 rounded-2xl bg-surface-2 p-4">
              <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">Referência</p>
              <ImageDrop images={refImage} onChange={setRefImage} label="Envie um print da página" />
              <div className="relative">
                <Link2 className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
                <Input className="pl-9" placeholder="ou cole o link: https://..." value={refUrl} onChange={(e) => setRefUrl(e.target.value)} />
              </div>
            </div>
          )}
          {mode === "zero" && (
            <Field label="Descreva a página">
              <Textarea className="min-h-28" placeholder="Ex.: Página de vendas do meu curso de confeitaria, tom acolhedor, com seção de receitas que a aluna aprende, depoimentos, bônus e garantia. Referências: https://..." value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            </Field>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Nome da página"><Input placeholder="Ex.: Curso de Confeitaria" value={brief.name} onChange={(e) => set("name", e.target.value)} /></Field>
            <Field label="Link de checkout (opcional)"><Input placeholder="https://pay.hotmart.com/..." value={brief.checkout_url} onChange={(e) => set("checkout_url", e.target.value)} /></Field>
          </div>
          <Field label="Sobre o produto / oferta">
            <Textarea className="min-h-20" placeholder="O que é, para quem, o que a pessoa recebe, preço, bônus e garantia." value={brief.about} onChange={(e) => set("about", e.target.value)} />
          </Field>
          <Field
            label="Copy pronta (opcional)"
            hint={copies.length > 0 ? (
              <Select className="mt-1 h-8 text-xs" value="" onChange={(e) => applyCopy(e.target.value)}>
                <option value="">Puxar uma copy do Robô de Copy...</option>
                {copies.map((c) => <option key={c.id} value={c.id}>{c.title || "Copy"}</option>)}
              </Select>
            ) : "Gere uma copy no Robô de Copy e puxe aqui."}
          >
            <Textarea className="min-h-24" placeholder="Cole aqui a copy que a página deve usar." value={brief.copy} onChange={(e) => set("copy", e.target.value)} />
          </Field>
          {mode !== "remix" && (
            <div>
              <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Estilo visual</p>
              <div className="flex flex-wrap items-center gap-2">
                {STYLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => set("style", s.id)}
                    className={cn("rounded-full border px-3.5 py-1.5 text-sm", brief.style === s.id ? "border-primary bg-primary text-white" : "border-line text-muted hover:text-fg")}
                  >
                    {s.label}
                  </button>
                ))}
                <label className="ml-auto flex items-center gap-2 text-xs text-muted">
                  Cor principal
                  <input type="color" value={brief.color || "#6d5efc"} onChange={(e) => set("color", e.target.value)} className="size-8 cursor-pointer rounded-lg border border-line bg-transparent" />
                  {brief.color && <button type="button" onClick={() => set("color", "")} className="underline">automática</button>}
                </label>
              </div>
            </div>
          )}
          <Field label="Imagens para usar na página (opcional)" hint="Logo, foto do especialista, mockup do produto. Até 4.">
            <ImageDrop images={assets} onChange={setAssets} max={4} keepPng />
          </Field>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-xs text-muted">{costNote}</p>
            <Button variant="brand" size="lg" onClick={generate}><Wand2 className="size-4" /> Criar página com IA</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface px-6 py-12 text-center md:py-16">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/10" />
        <div className="relative">
          <Badge tone="brand">Surreal Page Architect</Badge>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight md:text-5xl">Páginas que <span className="text-brand">conquistam</span> e convertem</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted md:text-base">Crie landing pages premium com IA. Edite visualmente e publique em segundos.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button variant="brand" size="lg" onClick={() => setView("start")}><Sparkles className="size-4" /> Criar com IA</Button>
            <Button variant="outline" size="lg" onClick={() => setImportOpen(true)}><Code2 className="size-4" /> Importar HTML</Button>
          </div>
        </div>
      </div>

      <section className="mt-8">
        <h3 className="mb-3 font-display text-lg font-bold">Minhas páginas</h3>
        {!pages ? (
          <div className="flex justify-center py-10"><Spinner /></div>
        ) : pages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">Nenhuma página ainda. Crie com IA, use um template ou importe um HTML.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pages.map((p) => (
              <div key={p.id} className="group relative overflow-hidden rounded-2xl border border-line bg-surface">
                <button onClick={() => setEditing(p)} className="block w-full text-left" aria-label={`Abrir ${p.name}`}>
                  <PageThumb html={p.html} className="aspect-[16/10] w-full" />
                </button>
                <div className="flex items-center gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.name}</p>
                    <p className="text-xs text-muted">Editada {timeAgo(p.updated_at)}</p>
                  </div>
                  {p.published && <Badge tone="success"><Globe className="size-3" /> No ar</Badge>}
                  <div className="relative">
                    <button onClick={() => setMenu(menu === p.id ? null : p.id)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Mais opções"><MoreVertical className="size-4" /></button>
                    {menu === p.id && (
                      <div className="absolute right-0 bottom-9 z-10 w-40 overflow-hidden rounded-xl border border-line bg-surface py-1 shadow-xl" onMouseLeave={() => setMenu(null)}>
                        {[
                          { label: "Editar", icon: PenLine, run: () => setEditing(p) },
                          { label: "Duplicar", icon: CopyIcon, run: () => openNew(`${p.name} (cópia)`, p.html) },
                          { label: "Baixar HTML", icon: Download, run: () => downloadHtml(p.name, p.html) },
                          { label: "Excluir", icon: Trash2, run: () => remove(p), danger: true },
                        ].map((it) => (
                          <button
                            key={it.label}
                            onClick={() => { setMenu(null); it.run(); }}
                            className={cn("flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-surface-2", it.danger && "text-danger")}
                          >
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

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onImport={async (name, html) => { await openNew(name, html); setImportOpen(false); }} />
    </div>
  );
}
