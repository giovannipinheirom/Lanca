import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileCode2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { PageThumb } from "../../tools/paginas/PageFrame";
import { ensureSections } from "../../tools/paginas/pageDoc";
import { backend } from "../../lib/backend";
import { TOOL_META } from "../../lib/catalog";
import type { Template, ToolId } from "../../lib/types";
import { errorMessage } from "../../lib/utils";
import { TOOL_VIEWS } from "../../tools/registry";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select, Switch, Textarea } from "../../components/ui";

type Draft = Omit<Template, "id" | "uses" | "likes" | "favorite" | "created_at"> & { id?: string };

// Só as ferramentas que já têm galeria de modelos
const TOOLS_WITH_MODELS = (Object.keys(TOOL_VIEWS) as ToolId[]).filter((id) => TOOL_VIEWS[id]?.Models);

export default function TemplatesAdmin() {
  const [tool, setTool] = useState<ToolId>(TOOLS_WITH_MODELS[0] ?? "criativos");
  const [items, setItems] = useState<Template[]>([]);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const isPage = tool === "paginas";
  const load = () => backend.adminListTemplates(tool).then(setItems).catch((e) => toast.error(errorMessage(e)));
  useEffect(() => { load(); }, [tool]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(file: File) {
    if (!editing) return;
    setUploading(true);
    try {
      const url = await backend.adminUploadTemplateImage(file);
      setEditing((d) => (d ? { ...d, image_url: url } : d));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!editing) return;
    if (isPage ? !editing.name.trim() || !editing.html?.trim() : !editing.name.trim() || !editing.image_url) {
      return toast.error(isPage ? "Preencha o nome e o HTML do template" : "Preencha o nome e envie a imagem");
    }
    setSaving(true);
    try {
      const { id, tool_id, image_url, prompt, sort, active, description, html } = editing;
      await backend.adminSaveTemplate({
        id, tool_id, image_url, prompt, sort, active, description, html: isPage ? ensureSections(html ?? "") : null,
        name: editing.name.trim(),
        category: editing.category.trim() || "anúncio",
      });
      setEditing(null);
      load();
      toast.success("Modelo salvo");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove(t: Template) {
    if (!confirm(`Excluir o modelo "${t.name}"?`)) return;
    try {
      await backend.adminDeleteTemplate(t.id);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted">Ferramenta</span>
          <Select className="w-48" value={tool} onChange={(e) => setTool(e.target.value as ToolId)}>
            {TOOLS_WITH_MODELS.map((id) => <option key={id} value={id}>{TOOL_META[id].menuLabel}</option>)}
          </Select>
        </div>
        <Button onClick={() => setEditing({ tool_id: tool, name: "", category: tool === "fotos" ? "Profissional" : isPage ? "Vendas" : "anúncio", description: "", image_url: "", prompt: "", sort: items.length + 1, active: true, html: isPage ? "" : null })}>
          <Plus className="size-4" /> Novo modelo
        </Button>
      </div>
      <p className="text-sm text-muted">
        {isPage
          ? "Templates de página aparecem na aba Templates das Páginas, junto com os 6 que já vêm com a plataforma. Cole o HTML de uma página que já converteu."
          : "Use criativos que já venderam bem. O cliente escolhe um modelo e a IA recria o estilo com a foto e a copy dele."}
      </p>

      {items.length === 0 ? (
        <EmptyState icon={<Upload className="size-5" />} title="Nenhum modelo cadastrado" text="Envie a primeira imagem para montar a galeria." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {items.map((t) => (
            <Card key={t.id} className="overflow-hidden">
              {t.image_url ? <img src={t.image_url} alt={t.name} className="aspect-[4/5] w-full object-cover" /> : <PageThumb html={t.html ?? ""} className="aspect-[4/5] w-full" />}
              <div className="p-3">
                <p className="truncate text-sm font-semibold">{t.name}</p>
                <p className="text-xs text-muted">{t.category} · {t.uses} usos · {t.likes} curtidas</p>
                {!t.active && <Badge className="mt-1">Oculto</Badge>}
                <div className="mt-2 flex gap-1">
                  <Button size="sm" variant="outline" onClick={() => setEditing(t)}><Pencil className="size-3.5" /></Button>
                  <Button size="sm" variant="danger" onClick={() => remove(t)} aria-label="Excluir"><Trash2 className="size-3.5" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <Modal
          open
          wide
          onClose={() => setEditing(null)}
          title={editing.id ? "Editar modelo" : "Novo modelo"}
          footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button><Button onClick={save} loading={saving}>Salvar</Button></>}
        >
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <div>
              {editing.image_url ? (
                <img src={editing.image_url} alt="" className="aspect-[4/5] w-full rounded-xl border border-line object-cover" />
              ) : isPage ? (
                <PageThumb html={editing.html ?? ""} className="aspect-[4/5] w-full rounded-xl border border-line" />
              ) : (
                <div className="aspect-[4/5] w-full rounded-xl border border-dashed border-line" />
              )}
              <label className="mt-2 flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line text-sm hover:bg-surface-2">
                <Upload className="size-4" /> {uploading ? "Enviando..." : isPage ? "Capa (opcional)" : "Enviar imagem"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
              </label>
              {isPage && (
                <label className="mt-2 flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl border border-line text-sm hover:bg-surface-2">
                  <FileCode2 className="size-4" /> Enviar .html
                  <input type="file" accept=".html,.htm,text/html" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const h = await f.text(); setEditing((d) => (d ? { ...d, html: h } : d)); } }} />
                </label>
              )}
            </div>
            <div className="space-y-4">
              <Field label="Nome"><Input placeholder="Ex.: Roubo ao Cofre" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></Field>
              <Field label="Categoria" hint="Vira um filtro na galeria."><Input value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} /></Field>
              <Field label="Descrição curta" hint="Aparece no card. Ex.: ótimo para advogados e consultores."><Input value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
              {isPage ? (
                <Field label="HTML do template" hint="Documento completo. Cada bloco do <body> vira uma seção do editor.">
                  <Textarea className="min-h-32 font-mono text-[11px]" value={editing.html ?? ""} onChange={(e) => setEditing({ ...editing, html: e.target.value })} spellCheck={false} />
                </Field>
              ) : (
                <Field label="Orientação para a IA (opcional)" hint="Ex.: manter o cofre aberto ao fundo e as notas voando.">
                  <Textarea className="min-h-20" value={editing.prompt} onChange={(e) => setEditing({ ...editing, prompt: e.target.value })} />
                </Field>
              )}
              <div className="flex items-center gap-6">
                <Field label="Ordem" className="w-24"><Input type="number" value={editing.sort} onChange={(e) => setEditing({ ...editing, sort: Number(e.target.value) })} /></Field>
                <label className="mt-5 flex items-center gap-2 text-sm"><Switch checked={editing.active} onChange={(v) => setEditing({ ...editing, active: v })} label="Visível" /> Visível para os clientes</label>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
