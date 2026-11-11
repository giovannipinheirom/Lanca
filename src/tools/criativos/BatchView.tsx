import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Bookmark, BookmarkCheck, Download, Loader2, Pause, Pencil, Play, Plus, RotateCw, Square, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { backend } from "../../lib/backend";
import { MODELS } from "../../lib/catalog";
import { downloadFile } from "../../lib/images";
import { downloadZip, generationFiles } from "../../lib/exportKit";
import { cn, errorMessage } from "../../lib/utils";
import { Button, Modal, Textarea } from "../../components/ui";
import type { Batch, BatchItem, useBatch } from "./useBatch";

const ASPECT_CLASS = { "1:1": "aspect-square", "4:5": "aspect-[4/5]", "9:16": "aspect-[9/16]", "16:9": "aspect-video" } as const;

type Controls = ReturnType<typeof useBatch>;

function ItemCard({ batch, item, controls, onOpen, onEdit }: {
  batch: Batch;
  item: BatchItem;
  controls: Controls;
  onOpen: (url: string) => void;
  onEdit: (item: BatchItem) => void;
}) {
  const g = item.generation;
  const copy = batch.copies[item.copyIndex];

  async function toggleSave() {
    if (!g) return;
    try {
      await backend.updateGeneration(g.id, { saved: !g.saved });
      controls.updateItem(item.key, { generation: { ...g, saved: !g.saved } });
      toast.success(g.saved ? "Removido da biblioteca" : "Salvo na biblioteca");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  async function remove() {
    if (g) {
      try {
        await backend.updateGeneration(g.id, { hidden: true, saved: false });
      } catch (e) {
        return toast.error(errorMessage(e));
      }
    }
    controls.removeItem(item.key);
  }

  return (
    <div className="flex flex-col">
      <div className={cn("relative overflow-hidden rounded-2xl border border-line bg-surface-2", ASPECT_CLASS[batch.base.aspect])}>
        {item.status === "done" && g?.file_url && (
          <button onClick={() => onOpen(g.file_url!)} className="size-full" aria-label="Ver em tamanho grande">
            <img src={g.file_url} alt={copy?.headline ?? ""} className="size-full object-cover" />
          </button>
        )}
        {item.status === "running" && (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-xs text-muted bg-surface-2">
            <Loader2 className="size-6 animate-spin text-primary" />
            {item.editOf ? "EDITANDO..." : "GERANDO..."}
          </div>
        )}
        {item.status === "queued" && (
          <div className="flex size-full items-center justify-center text-xs font-semibold tracking-wider text-muted/70">NA FILA</div>
        )}
        {item.status === "error" && (
          <div className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center text-xs text-danger">
            <AlertTriangle className="size-5" />
            {item.error}
            <Button size="sm" variant="outline" onClick={() => controls.retry(item.key)}><RotateCw className="size-3.5" /> Tentar de novo</Button>
          </div>
        )}
        {(item.status === "queued" || item.status === "running") && copy && (
          <p className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/50 to-transparent px-3 py-2 text-xs text-white">{copy.headline}</p>
        )}
      </div>
      {item.status === "done" && g && (
        <div className="mt-2 flex flex-wrap gap-1">
          <button onClick={() => downloadFile(g.file_url!, `criativo-${g.id.slice(0, 8)}.${/^data:image\/jpeg|\.jpe?g($|\?)/.test(g.file_url!) ? "jpg" : "png"}`)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-fg"><Download className="size-3.5" /> Baixar</button>
          <button onClick={toggleSave} className={cn("flex items-center gap-1 rounded-lg px-2 py-1 text-xs", g.saved ? "bg-primary/10 text-primary" : "text-muted hover:bg-surface-2 hover:text-fg")}>
            {g.saved ? <BookmarkCheck className="size-3.5" /> : <Bookmark className="size-3.5" />} {g.saved ? "Salvo" : "Salvar"}
          </button>
          <button onClick={() => onEdit(item)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-fg"><Pencil className="size-3.5" /> Editar</button>
          <button onClick={remove} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-danger/10 hover:text-danger"><Trash2 className="size-3.5" /> Excluir</button>
        </div>
      )}
    </div>
  );
}

export function BatchView({ batch, controls, onNew }: { batch: Batch; controls: Controls; onNew: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [editing, setEditing] = useState<BatchItem | null>(null);
  const [instructions, setInstructions] = useState("");

  const total = batch.items.filter((i) => !i.editOf).length;
  const done = batch.items.filter((i) => !i.editOf && i.status === "done").length;
  const pending = batch.items.filter((i) => i.status === "queued" || i.status === "running").length;
  const finished = batch.state === "done" || batch.state === "stopped";
  const modelLabel = MODELS.image.find((m) => m.id === batch.base.model)?.label ?? batch.base.model;

  return (
    <div>
      {batch.interrupted && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-warning/30 bg-warning/5 px-4 py-3 text-sm">
          <AlertTriangle className="size-4 text-warning" />
          <span className="flex-1">Lote anterior interrompido — {done} {done === 1 ? "pronto" : "prontos"}, {pending} {pending === 1 ? "pendente" : "pendentes"}.</span>
          <Button size="sm" variant="ghost" onClick={controls.discard}>Descartar</Button>
          <Button size="sm" onClick={controls.resume}><Play className="size-3.5" /> Retomar</Button>
        </div>
      )}
      {batch.stopReason && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          <AlertTriangle className="size-4" />
          <span className="flex-1">{batch.stopReason}</span>
          {batch.stopCode === "MISSING_USER_KEY" && <Link to="/configuracoes?aba=api"><Button size="sm" variant="outline">Cadastrar chave</Button></Link>}
          {(batch.stopCode === "NO_CREDITS" || batch.stopCode === "TOOL_LOCKED") && <Link to="/configuracoes?aba=plano"><Button size="sm" variant="outline">Ver planos</Button></Link>}
          <Button size="sm" onClick={controls.resume}>Tentar de novo</Button>
        </div>
      )}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold">{finished ? "Ativos de Performance" : "Gerando seus criativos"}</h2>
          <p className="text-sm text-muted">
            {finished
              ? `${done} ${done === 1 ? "criativo" : "criativos"} · clique em Salvar para guardar na biblioteca`
              : `${done} de ${total} prontos · Modelo atual: ${modelLabel}`}
          </p>
        </div>
        <div className="flex gap-2">
          {batch.state === "running" && <Button variant="outline" size="sm" onClick={controls.pause}><Pause className="size-3.5" /> Pausar</Button>}
          {batch.state === "paused" && !batch.interrupted && !batch.stopReason && <Button size="sm" onClick={controls.resume}><Play className="size-3.5" /> Continuar</Button>}
          {!finished && <Button variant="danger" size="sm" onClick={controls.stop}><Square className="size-3.5" /> Parar</Button>}
          {done > 1 && (
            <Button variant="outline" size="sm" onClick={() => downloadZip("criativos", generationFiles(batch.items.filter((i) => i.status === "done" && i.generation).map((i) => i.generation!)))}>
              <Download className="size-3.5" /> Baixar todos (.zip)
            </Button>
          )}
          {finished && <Button variant="brand" size="sm" onClick={onNew}><Plus className="size-3.5" /> Novo lote</Button>}
        </div>
      </div>

      {!finished && (
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-surface-2">
          <div className="bg-brand h-full transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {batch.items.map((item) => (
          <ItemCard key={item.key} batch={batch} item={item} controls={controls} onOpen={setPreview} onEdit={(i) => { setEditing(i); setInstructions(""); }} />
        ))}
      </div>

      <Modal open={!!preview} onClose={() => setPreview(null)} title="Criativo" wide>
        {preview && <img src={preview} alt="" className="mx-auto max-h-[70vh] rounded-xl" />}
      </Modal>

      <Modal
        open={!!editing}
        onClose={() => setEditing(null)}
        title="Editar criativo com IA"
        footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancelar</Button><Button disabled={!instructions.trim()} onClick={() => { if (editing) controls.edit(editing.key, instructions); setEditing(null); }}>Gerar nova versão</Button></>}
      >
        <p className="mb-3 text-sm text-muted">Diga o que mudar. A IA mantém o resto do criativo. A nova versão aparece ao lado da original e conta como uma geração.</p>
        <Textarea autoFocus value={instructions} onChange={(e) => setInstructions(e.target.value)} placeholder="Ex.: troque o fundo para azul escuro e deixe o título maior" />
      </Modal>
    </div>
  );
}
