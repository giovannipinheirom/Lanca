import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDown, ArrowLeft, ArrowUp, Check, ChevronRight, Code2, Copy as CopyIcon, Download, ExternalLink, Eye, Globe, Layers, MessageSquare,
  Plus, Redo2, Save, Send, Settings2, Sparkles, Trash2, Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { GenerationError, type Page } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, Field, Input, Modal, Select, Spinner, Textarea } from "../../components/ui";
import { DeviceToggle } from "./PageFrame";
import { DEVICE_WIDTH, PAGE_SANDBOX, type Device } from "./frame";
import { PreviewModal } from "./PreviewModal";
import { withEditor } from "./editorScript";
import { creditsLabel } from "../../lib/offers";
import {
  downloadHtml, duplicateSection, getBody, getCss, getSection, insertSection, moveSection, removeSection, replaceBody, replaceSection, sections,
  setTitle, slugify,
} from "./pageDoc";

type Panel = "chat" | "sections" | "config";
interface ChatItem { role: "user" | "ai"; text: string; ok?: boolean }

const QUICK: { label: string; instruction: string; scope?: "page" }[] = [
  { label: "Mudar cores", instruction: "Troque a paleta de cores por uma combinação nova, moderna e harmoniosa, mantendo bom contraste.", scope: "page" },
  { label: "Melhorar copy", instruction: "Melhore a copy: ganchos mais específicos, benefícios mais claros e CTAs mais fortes, sem inventar provas." },
  { label: "Espaçamento", instruction: "Melhore o espaçamento e o respiro entre elementos e seções, deixando a leitura mais confortável." },
  { label: "Reestilizar hero", instruction: "Reestilize completamente a seção Hero com um layout mais impactante e moderno, mantendo a mensagem.", scope: "page" },
  { label: "Dark mode", instruction: "Converta a página para um tema escuro elegante (dark mode), mantendo a cor principal nos destaques.", scope: "page" },
  { label: "Light mode", instruction: "Converta a página para um tema claro e limpo (light mode), mantendo a cor principal nos destaques.", scope: "page" },
  { label: "Mobile first", instruction: "Otimize a página para celular: tamanhos de fonte, botões grandes, colunas empilhadas e menos texto por bloco.", scope: "page" },
];

const SECTION_IDEAS = ["Depoimentos", "Perguntas frequentes", "Garantia", "Bônus", "Sobre o especialista", "Comparativo antes x depois", "Chamada final com CTA"];

function savedLabel(at: Date | null, now: number) {
  if (!at) return "Não salvo";
  const s = Math.round((now - at.getTime()) / 1000);
  return s < 5 ? "Salvo agora" : s < 60 ? `Salvo há ${s}s` : `Salvo há ${Math.floor(s / 60)} min`;
}

export function PageEditor({ page, onClose, onDuplicate }: { page: Page; onClose: () => void; onDuplicate: (p: Page) => void }) {
  const { access, plan, profile, refresh, toolById } = useApp();
  const [model] = useModel("text");
  const navigate = useNavigate();
  const frame = useRef<HTMLIFrameElement>(null);
  const scrollY = useRef(0);

  const [name, setName] = useState(page.name);
  const [html, setHtml] = useState(page.html);
  const [frameHtml, setFrameHtml] = useState(page.html);
  const [past, setPast] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [device, setDevice] = useState<Device>("desktop");
  const [zoom, setZoom] = useState(0); // 0 = ajustar à área disponível
  const [panel, setPanel] = useState<Panel | null>("chat");
  const canvas = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [selected, setSelected] = useState<number | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(new Date(page.updated_at));
  const [saving, setSaving] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [chat, setChat] = useState<ChatItem[]>([]);
  const [instruction, setInstruction] = useState("");
  const [scope, setScope] = useState<"page" | "section">("page");
  const [busy, setBusy] = useState(false);
  const [newSection, setNewSection] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [published, setPublished] = useState({ on: page.published, slug: page.slug });
  const [slug, setSlug] = useState(page.slug ?? slugify(page.name));
  const [publishing, setPublishing] = useState(false);
  const firstRender = useRef(true);

  const list = sections(html);
  const sel = selected !== null && selected < list.length ? selected : null;
  const canAi = access.paginas?.status === "full";
  const publicUrl = `${window.location.origin}/p/${published.slug ?? slug}`;

  // Versão mais recente (a IA pode levar ~1 min; o resultado entra sobre o que estiver na tela)
  const htmlRef = useRef(page.html);
  const show = (next: string, reload: boolean) => {
    htmlRef.current = next;
    setHtml(next);
    if (reload) setFrameHtml(next);
  };

  // Toda mudança vira um passo de desfazer; reload=false quando veio da própria prévia (texto editado)
  const commit = useCallback((next: string, reload = true) => {
    const prev = htmlRef.current;
    if (prev === next) return;
    setPast((p) => [...p.slice(-49), prev]);
    setFuture([]);
    htmlRef.current = next;
    setHtml(next);
    if (reload) setFrameHtml(next);
  }, []);

  function undo() {
    const prev = past[past.length - 1];
    if (prev === undefined) return;
    setPast(past.slice(0, -1));
    setFuture([htmlRef.current, ...future]);
    show(prev, true);
  }

  function redo() {
    const next = future[0];
    if (next === undefined) return;
    setFuture(future.slice(1));
    setPast([...past, htmlRef.current]);
    show(next, true);
  }

  const save = useCallback(async (h: string, n: string) => {
    setSaving(true);
    try {
      await backend.savePage(page.id, { html: h, name: n.trim() || "Página sem nome" });
      setSavedAt(new Date());
    } catch (e) {
      toast.error(`Não foi possível salvar: ${errorMessage(e)}`);
    } finally {
      setSaving(false);
    }
  }, [page.id]);

  // Salvamento automático 1,2 s depois da última mudança
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    const t = setTimeout(() => save(html, name), 1200);
    return () => clearTimeout(t);
  }, [html, name, save]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth - 24, h: el.clientHeight - 24 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Mensagens da prévia (só do nosso iframe)
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow || !e.data?.__hubia) return;
      const d = e.data;
      if (d.type === "ready" && scrollY.current) frame.current?.contentWindow?.postMessage({ __hubia: 1, type: "scroll", y: scrollY.current }, "*");
      if (d.type === "scroll") scrollY.current = d.y;
      if (d.type === "select") { setSelected(d.index); setScope("section"); }
      if (d.type === "html" && typeof d.html === "string") commit(d.html, false);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [commit]);

  function selectSection(i: number) {
    setSelected(i);
    setScope("section");
    frame.current?.contentWindow?.postMessage({ __hubia: 1, type: "select", index: i }, "*");
  }

  function onAiError(e: unknown) {
    const msg = errorMessage(e);
    if (e instanceof GenerationError && e.code === "MISSING_USER_KEY") toast.error(msg, { action: { label: "Cadastrar chave", onClick: () => navigate("/configuracoes?aba=api") } });
    else if (e instanceof GenerationError && ["NO_CREDITS", "TOOL_LOCKED", "EDIT_NEEDS_ACCESS"].includes(e.code ?? "")) toast.error(msg, { action: { label: "Ver planos", onClick: () => navigate("/configuracoes?aba=plano") } });
    else toast.error(msg);
    return msg;
  }

  async function runEdit(text: string, forceScope?: "page") {
    const s = forceScope ?? (scope === "section" && sel !== null ? "section" : "page");
    const target = s === "section" ? list[sel!]?.name : null;
    setChat((c) => [...c, { role: "user", text: target ? `${text} (seção ${target})` : text }]);
    setInstruction("");
    setBusy(true);
    try {
      const css = getCss(html);
      const res = await backend.editPageAi({ model, instruction: text, css, html: s === "section" ? getSection(html, sel!) : getBody(html), scope: s });
      const latest = htmlRef.current;
      commit(s === "section" ? replaceSection(latest, sel!, res.html, res.css) : replaceBody(latest, res.html, res.css));
      setChat((c) => [...c, { role: "ai", text: "Pronto! Alteração aplicada. Se não gostou, use Desfazer.", ok: true }]);
      refresh().catch(() => {});
    } catch (e) {
      setChat((c) => [...c, { role: "ai", text: onAiError(e), ok: false }]);
    } finally {
      setBusy(false);
    }
  }

  async function addSection(text: string) {
    setBusy(true);
    try {
      const res = await backend.addPageSection({ model, instruction: text, css: getCss(html), sections: list.map((s) => s.name), about: name });
      commit(insertSection(htmlRef.current, res.html, res.css, sel));
      setNewSection("");
      toast.success("Seção adicionada");
      refresh().catch(() => {});
    } catch (e) {
      onAiError(e);
    } finally {
      setBusy(false);
    }
  }

  async function publish(on: boolean) {
    if (on && !/^[a-z0-9][a-z0-9-]{2,59}$/.test(slug)) return toast.error("Use de 3 a 60 letras minúsculas, números e hífen");
    setPublishing(true);
    try {
      await save(html, name);
      const p = await backend.publishPage(page.id, on ? slug : null);
      setPublished({ on: p.published, slug: p.slug });
      toast.success(on ? "Página publicada!" : "Página despublicada");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPublishing(false);
    }
  }

  const aiNote = profile?.role === "admin" ? "Administrador: sem custo." : plan?.byok ? "Usa a sua chave de API." : `Cada edição com IA custa ${creditsLabel(toolById("paginas")?.extra_credit_cost ?? 1)}.`;
  // Computador renderiza em 1280 px; "Ajustar" reduz para caber na área da prévia
  const frameWidth = DEVICE_WIDTH[device] ?? 1280;
  const scale = zoom || (box.w > 0 ? Math.min(1, box.w / frameWidth) : 1);

  const iconBtn = (p: Panel, icon: ReactNode, label: string) => (
    <button
      onClick={() => setPanel(panel === p ? null : p)}
      title={label}
      aria-label={label}
      className={cn("flex size-10 items-center justify-center rounded-xl transition", panel === p ? "bg-primary text-white" : "text-muted hover:bg-surface-2 hover:text-fg")}
    >
      {icon}
    </button>
  );

  return (
    <div className="flex h-[calc(100vh-11rem)] min-h-[600px] flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      {/* Barra superior */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <button onClick={() => { save(html, name); onClose(); }} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Voltar para Minhas páginas"><ArrowLeft className="size-4" /></button>
        <div className="flex min-w-0 items-center gap-1 text-sm">
          <button onClick={() => { save(html, name); onClose(); }} className="text-muted hover:text-fg">Páginas</button>
          <ChevronRight className="size-3.5 text-muted" />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => name.trim() && commit(setTitle(html, name.trim()), false)}
            className="w-44 min-w-0 rounded-md bg-transparent px-1 py-0.5 font-medium outline-none hover:bg-surface-2 focus:bg-surface-2"
            aria-label="Nome da página"
          />
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={undo} disabled={!past.length} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 disabled:opacity-40" title="Desfazer" aria-label="Desfazer"><Undo2 className="size-4" /></button>
          <button onClick={redo} disabled={!future.length} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 disabled:opacity-40" title="Refazer" aria-label="Refazer"><Redo2 className="size-4" /></button>
        </div>
        <DeviceToggle value={device} onChange={setDevice} />
        <Select className="h-8 w-24 text-xs" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="Zoom">
          <option value={0}>Ajustar</option>
          {[0.5, 0.75, 1].map((z) => <option key={z} value={z}>{z * 100}%</option>)}
        </Select>
        <button onClick={() => setCode(html)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-surface-2 hover:text-fg"><Code2 className="size-4" /> Código</button>
        <span className="ml-auto flex items-center gap-1 text-xs text-muted">{saving ? <><Spinner className="size-3.5" /> Salvando...</> : savedLabel(savedAt, now)}</span>
        <button onClick={() => downloadHtml(name, html)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" title="Baixar HTML" aria-label="Baixar HTML"><Download className="size-4" /></button>
        <button onClick={() => onDuplicate({ ...page, name, html })} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" title="Duplicar" aria-label="Duplicar"><CopyIcon className="size-4" /></button>
        <Button size="sm" variant="outline" onClick={() => setPreview(true)}><Eye className="size-3.5" /> Preview</Button>
        <Button size="sm" variant="outline" onClick={() => save(html, name)} loading={saving}><Save className="size-3.5" /> Salvar</Button>
        <Button size="sm" variant="brand" onClick={() => setPublishOpen(true)}><Globe className="size-3.5" /> {published.on ? "Publicada" : "Publicar"}</Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Coluna de ícones + painel */}
        <div className="flex border-line max-lg:order-2 max-lg:max-h-[45%] max-lg:border-t lg:border-r">
          <div className="flex flex-col gap-1 border-r border-line p-2">
            {iconBtn("chat", <MessageSquare className="size-4" />, "Chat com IA")}
            {iconBtn("sections", <Layers className="size-4" />, "Seções")}
            {iconBtn("config", <Settings2 className="size-4" />, "Configurações")}
          </div>
          <div className={cn("scroll-thin w-full flex-col overflow-y-auto p-4 lg:w-80", panel ? "flex" : "hidden")}>
            {panel === "chat" && (
              <div className="flex min-h-full flex-col">
                <p className="flex items-center gap-2 font-display font-semibold"><Sparkles className="size-4 text-primary" /> Editar com IA</p>
                <p className="mt-1 text-xs text-muted">Use o chat para editar a página inteira com IA, ou clique em ações rápidas. Clique numa seção da prévia para editar só ela; dê dois cliques num texto para mudar à mão.</p>
                {!canAi && profile?.role !== "admin" ? (
                  <p className="mt-4 rounded-xl bg-warning/10 p-3 text-xs text-warning">A edição com IA faz parte do acesso completo às Páginas. A edição manual (dois cliques no texto, código e seções) continua liberada.</p>
                ) : (
                  <>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {QUICK.map((q) => (
                        <button key={q.label} disabled={busy} onClick={() => runEdit(q.instruction, q.scope)} className="rounded-full bg-surface-2 px-2.5 py-1 text-xs hover:bg-primary/10 hover:text-primary disabled:opacity-50">{q.label}</button>
                      ))}
                    </div>
                    <div className="scroll-thin mt-4 flex-1 space-y-2 overflow-y-auto">
                      {chat.map((m, i) => (
                        <div key={i} className={cn("rounded-xl px-3 py-2 text-xs", m.role === "user" ? "ml-6 bg-primary text-white" : m.ok ? "mr-4 bg-success/10 text-fg" : "mr-4 bg-danger/10 text-danger")}>
                          {m.role === "ai" && m.ok && <Check className="mr-1 inline size-3 text-success" />}{m.text}
                        </div>
                      ))}
                      {busy && <div className="mr-4 flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted"><Spinner className="size-3.5" /> Editando a página... (pode levar até 1 minuto)</div>}
                    </div>
                    <div className="mt-3 space-y-2">
                      <div className="flex gap-1 rounded-lg bg-surface-2 p-0.5 text-xs">
                        <button onClick={() => setScope("page")} className={cn("flex-1 rounded-md py-1", scope === "page" ? "bg-surface shadow-sm" : "text-muted")}>Página inteira</button>
                        <button onClick={() => sel !== null && setScope("section")} disabled={sel === null} className={cn("flex-1 truncate rounded-md px-1 py-1 disabled:opacity-50", scope === "section" && sel !== null ? "bg-surface shadow-sm" : "text-muted")}>
                          {sel !== null ? `Seção: ${list[sel]?.name}` : "Selecione uma seção"}
                        </button>
                      </div>
                      <form onSubmit={(e) => { e.preventDefault(); if (instruction.trim().length >= 3) runEdit(instruction.trim()); }} className="flex items-end gap-2 rounded-xl border border-line p-2 focus-within:border-primary">
                        <textarea
                          value={instruction}
                          onChange={(e) => setInstruction(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
                          rows={2}
                          placeholder="Descreva uma alteração..."
                          className="min-w-0 flex-1 resize-none bg-transparent text-sm outline-none"
                          aria-label="Alteração para a IA"
                        />
                        <button type="submit" disabled={busy || instruction.trim().length < 3} className="bg-brand flex size-8 shrink-0 items-center justify-center rounded-lg text-white disabled:opacity-50" aria-label="Enviar"><Send className="size-4" /></button>
                      </form>
                      <p className="text-[11px] text-muted">{aiNote}</p>
                    </div>
                  </>
                )}
              </div>
            )}

            {panel === "sections" && (
              <div>
                <p className="font-display font-semibold">Seções</p>
                <p className="mt-1 text-xs text-muted">Clique para ir até a seção. Use as setas para reordenar.</p>
                <ul className="mt-3 space-y-1">
                  {list.map((s) => (
                    <li key={`${s.name}-${s.index}`} className={cn("group flex items-center gap-1 rounded-xl border px-2 py-1.5 text-sm", sel === s.index ? "border-primary bg-primary/5" : "border-transparent hover:bg-surface-2")}>
                      <button onClick={() => selectSection(s.index)} className="min-w-0 flex-1 truncate text-left">{s.name}</button>
                      <button onClick={() => { commit(moveSection(html, s.index, -1)); setSelected(s.index - 1); }} disabled={s.index === 0} className="rounded p-1 text-muted hover:text-fg disabled:opacity-30" aria-label="Subir"><ArrowUp className="size-3.5" /></button>
                      <button onClick={() => { commit(moveSection(html, s.index, 1)); setSelected(s.index + 1); }} disabled={s.index === list.length - 1} className="rounded p-1 text-muted hover:text-fg disabled:opacity-30" aria-label="Descer"><ArrowDown className="size-3.5" /></button>
                      <button onClick={() => commit(duplicateSection(html, s.index))} className="rounded p-1 text-muted hover:text-fg" aria-label="Duplicar seção"><CopyIcon className="size-3.5" /></button>
                      <button onClick={() => { if (confirm(`Remover a seção "${s.name}"?`)) { commit(removeSection(html, s.index)); setSelected(null); } }} className="rounded p-1 text-muted hover:text-danger" aria-label="Remover seção"><Trash2 className="size-3.5" /></button>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 rounded-2xl border border-dashed border-line p-3">
                  <p className="flex items-center gap-1 text-sm font-medium"><Plus className="size-4" /> Adicionar seção</p>
                  {canAi || profile?.role === "admin" ? (
                    <>
                      <Input className="mt-2" placeholder="Ex.: depoimentos em carrossel" value={newSection} onChange={(e) => setNewSection(e.target.value)} />
                      <div className="mt-2 flex flex-wrap gap-1">
                        {SECTION_IDEAS.map((s) => <button key={s} onClick={() => setNewSection(s)} className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted hover:text-primary">{s}</button>)}
                      </div>
                      <Button className="mt-3 w-full" size="sm" loading={busy} disabled={newSection.trim().length < 3} onClick={() => addSection(newSection.trim())}><Sparkles className="size-3.5" /> Criar com IA</Button>
                      <p className="mt-2 text-[11px] text-muted">Entra {sel !== null ? `depois de "${list[sel]?.name}"` : "antes do rodapé"}. {aiNote}</p>
                    </>
                  ) : (
                    <p className="mt-2 text-xs text-muted">Criar seções com IA faz parte do acesso completo às Páginas.</p>
                  )}
                </div>
              </div>
            )}

            {panel === "config" && (
              <div className="space-y-4">
                <p className="font-display font-semibold">Configurações</p>
                <Field label="Nome da página"><Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && commit(setTitle(html, name.trim()), false)} /></Field>
                <div className="rounded-xl bg-surface-2 p-3 text-sm">
                  <p className="font-medium">Publicação</p>
                  {published.on ? (
                    <>
                      <Badge tone="success" className="mt-1"><Globe className="size-3" /> No ar</Badge>
                      <a href={publicUrl} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-1 break-all text-xs text-primary hover:underline">{publicUrl} <ExternalLink className="size-3 shrink-0" /></a>
                    </>
                  ) : <p className="mt-1 text-xs text-muted">Ainda não publicada.</p>}
                  <Button size="sm" variant="outline" className="mt-3 w-full" onClick={() => setPublishOpen(true)}>Gerenciar publicação</Button>
                </div>
                <Button size="sm" variant="outline" className="w-full" onClick={() => downloadHtml(name, html)}><Download className="size-3.5" /> Baixar HTML</Button>
                <p className="text-xs text-muted">O HTML baixado funciona em qualquer hospedagem (Hostinger, Netlify, WordPress com bloco HTML...).</p>
              </div>
            )}
          </div>
        </div>

        {/* Prévia */}
        <div ref={canvas} className="flex min-h-0 flex-1 overflow-auto bg-surface-2 p-3 max-lg:order-1 max-lg:min-h-[50vh]">
          <iframe
            ref={frame}
            title="Prévia da página"
            srcDoc={withEditor(frameHtml)}
            sandbox={PAGE_SANDBOX}
            className="mx-auto shrink-0 rounded-xl border-0 bg-white shadow-lg"
            style={{ width: frameWidth, height: box.h > 0 ? box.h / scale : "100%", zoom: scale === 1 ? undefined : scale }}
          />
        </div>
      </div>

      {code !== null && (
        <Modal
          open
          wide
          onClose={() => setCode(null)}
          title="Código da página"
          footer={(
            <>
              <Button variant="ghost" onClick={() => setCode(null)}>Fechar</Button>
              <Button onClick={() => { commit(code); setCode(null); toast.success("Código aplicado"); }}>Aplicar alterações</Button>
            </>
          )}
        >
          <Textarea className="min-h-[55vh] font-mono text-[11px] leading-relaxed" value={code} onChange={(e) => setCode(e.target.value)} spellCheck={false} />
        </Modal>
      )}

      {preview && <PreviewModal html={html} title={name} onClose={() => setPreview(false)} />}

      <Modal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title="Publicar página"
        footer={published.on ? (
          <>
            <Button variant="danger" onClick={() => publish(false)} loading={publishing}>Despublicar</Button>
            <Button onClick={() => publish(true)} loading={publishing}>Atualizar endereço</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={() => setPublishOpen(false)}>Cancelar</Button>
            <Button variant="brand" onClick={() => publish(true)} loading={publishing}><Globe className="size-4" /> Publicar</Button>
          </>
        )}
      >
        <div className="space-y-4">
          <Field label="Endereço da página" hint="Letras minúsculas, números e hífen. As alterações salvas aparecem no link na hora.">
            <div className="flex items-center rounded-xl border border-line bg-surface-2 pl-3 text-sm focus-within:border-primary">
              <span className="shrink-0 text-muted">{window.location.host}/p/</span>
              <input value={slug} onChange={(e) => setSlug(slugify(e.target.value))} className="h-10 min-w-0 flex-1 bg-transparent pr-3 outline-none" aria-label="Endereço" />
            </div>
          </Field>
          {published.on && (
            <div className="flex items-center gap-2 rounded-xl bg-success/10 p-3 text-sm">
              <Globe className="size-4 shrink-0 text-success" />
              <a href={publicUrl} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-success hover:underline">{publicUrl}</a>
              <button onClick={() => navigator.clipboard.writeText(publicUrl).then(() => toast.success("Link copiado"))} className="rounded p-1 text-success hover:bg-success/10" aria-label="Copiar link"><CopyIcon className="size-4" /></button>
            </div>
          )}
          <p className="text-xs text-muted">Quer usar seu próprio domínio? Baixe o HTML e publique na sua hospedagem.</p>
        </div>
      </Modal>
    </div>
  );
}
