import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { backend } from "../../lib/backend";
import type { Training } from "../../lib/types";
import { errorMessage } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Modal, Switch, Textarea } from "../../components/ui";

type Draft = Omit<Training, "id"> & { id?: string };

export default function TrainingsAdmin() {
  const [items, setItems] = useState<Training[]>([]);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = () => backend.listTrainings().then(setItems).catch((e) => toast.error(errorMessage(e)));
  useEffect(() => { load(); }, []);

  async function save() {
    if (!editing) return;
    if (!editing.title.trim() || !editing.video_url.trim()) return toast.error("Preencha título e link do vídeo");
    setSaving(true);
    try {
      await backend.adminSaveTraining(editing);
      setEditing(null);
      load();
      toast.success("Aula salva");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove(t: Training) {
    if (!confirm(`Excluir a aula "${t.title}"?`)) return;
    try {
      await backend.adminDeleteTraining(t.id);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing({ title: "", description: "", video_url: "", sort: items.length + 1, published: true })}><Plus className="size-4" /> Nova aula</Button>
      </div>
      <Card>
        {items.length === 0 ? (
          <p className="p-5 text-sm text-muted">Nenhuma aula cadastrada. Use links do YouTube ou Vimeo.</p>
        ) : (
          items.map((t) => (
            <div key={t.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
              <span className="w-6 text-sm text-muted">{t.sort}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{t.title}</p>
                <p className="truncate text-xs text-muted">{t.video_url}</p>
              </div>
              {!t.published && <Badge>Rascunho</Badge>}
              <Button size="sm" variant="outline" onClick={() => setEditing(t)}>Editar</Button>
              <Button size="sm" variant="danger" onClick={() => remove(t)} aria-label="Excluir"><Trash2 className="size-3.5" /></Button>
            </div>
          ))
        )}
      </Card>

      {editing && (
        <Modal open onClose={() => setEditing(null)} title={editing.id ? "Editar aula" : "Nova aula"} footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button><Button onClick={save} loading={saving}>Salvar</Button></>}>
          <div className="space-y-4">
            <Field label="Título"><Input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Field>
            <Field label="Link do vídeo" hint="YouTube ou Vimeo."><Input value={editing.video_url} onChange={(e) => setEditing({ ...editing, video_url: e.target.value })} /></Field>
            <Field label="Descrição"><Textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            <div className="flex items-center gap-6">
              <Field label="Ordem" className="w-24"><Input type="number" value={editing.sort} onChange={(e) => setEditing({ ...editing, sort: Number(e.target.value) })} /></Field>
              <label className="mt-5 flex items-center gap-2 text-sm"><Switch checked={editing.published} onChange={(v) => setEditing({ ...editing, published: v })} label="Publicada" /> Publicada</label>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
