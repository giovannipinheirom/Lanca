import { useEffect, useState } from "react";
import { toast } from "sonner";
import { backend } from "../../lib/backend";
import type { KnowledgeDoc, MethodAction } from "../../lib/types";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Spinner, Switch, Textarea } from "../../components/ui";

const EMPTY: Omit<KnowledgeDoc, "updated_at"> = { key: "", titulo: "", conteudo: "", ativo: true, sort: 10 };

// Admin > Base de conhecimento (seção 5, F3): os textos das skills do Low Ticket OS que entram nos prompts,
// editáveis sem mexer no código. Só o servidor lê (o cliente nunca vê os prompts).
// Também aqui: custo em créditos das ações de IA do método (análise, modelagem, consultor).
export default function KnowledgeAdmin() {
  const [docs, setDocs] = useState<KnowledgeDoc[] | null>(null);
  const [editing, setEditing] = useState<Omit<KnowledgeDoc, "updated_at"> | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [actions, setActions] = useState<MethodAction[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    backend.adminListKnowledge().then(setDocs).catch(() => setDocs([]));
    backend.listMethodActions().then(setActions).catch(() => {});
  }, []);

  async function save() {
    if (!editing) return;
    setSaving(true);
    try {
      await backend.adminSaveKnowledge(editing);
      setDocs(await backend.adminListKnowledge());
      setEditing(null);
      toast.success("Texto salvo. Vale a partir da próxima geração.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function saveAction(a: MethodAction) {
    try {
      await backend.adminSaveMethodAction(a);
      setActions((x) => x.map((y) => (y.id === a.id ? a : y)));
      toast.success(`${a.name}: salvo.`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  if (docs === null) return <div className="flex min-h-40 items-center justify-center"><Spinner /></div>;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0 space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm text-muted">Entram em todo prompt das ferramentas usadas com uma oferta e das ações de IA, na ordem abaixo (até ~12 mil caracteres no total).</p>
          <Button variant="outline" onClick={() => { setEditing({ ...EMPTY }); setIsNew(true); }}>Novo texto</Button>
        </div>
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface">
          {docs.map((d) => (
            <li key={d.key}>
              <button onClick={() => { setEditing({ key: d.key, titulo: d.titulo, conteudo: d.conteudo, ativo: d.ativo, sort: d.sort }); setIsNew(false); }} className={cn("w-full p-4 text-left hover:bg-surface-2/60", editing?.key === d.key && !isNew && "bg-surface-2/60")}>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{d.titulo}</span>
                  {!d.ativo && <Badge>desligado</Badge>}
                  <span className="ml-auto font-mono text-xs text-muted">{d.key} · {d.conteudo.length} car.</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{d.conteudo}</p>
              </button>
            </li>
          ))}
        </ul>

        {editing && (
          <Card className="space-y-4 p-5">
            <div className="grid gap-4 md:grid-cols-[1fr_200px_100px]">
              <Field label="Título"><Input value={editing.titulo} maxLength={120} onChange={(e) => setEditing({ ...editing, titulo: e.target.value })} /></Field>
              <Field label="Chave" hint="minúsculas e hífen"><Input value={editing.key} disabled={!isNew} maxLength={60} onChange={(e) => setEditing({ ...editing, key: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })} className="font-mono" /></Field>
              <Field label="Ordem"><Input type="number" value={editing.sort} onChange={(e) => setEditing({ ...editing, sort: Number(e.target.value) || 0 })} className="font-mono" /></Field>
            </div>
            <Field label="Conteúdo" hint={`${editing.conteudo.length} de 20.000 caracteres`}>
              <Textarea value={editing.conteudo} maxLength={20000} onChange={(e) => setEditing({ ...editing, conteudo: e.target.value })} className="min-h-72 font-mono text-sm" />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm"><Switch checked={editing.ativo} onChange={(v) => setEditing({ ...editing, ativo: v })} label="Ativo" /> Ativo nos prompts</label>
              <Button variant="ghost" className="ml-auto" onClick={() => setEditing(null)}>Cancelar</Button>
              <Button onClick={save} loading={saving} disabled={!editing.titulo.trim() || editing.key.length < 2}>Salvar</Button>
            </div>
          </Card>
        )}
      </div>

      <Card className="h-fit overflow-hidden">
        <div className="border-b border-line p-4">
          <h3 className="font-display text-lg font-bold">Ações de IA do método</h3>
          <p className="mt-1 text-sm text-muted">Custo por uso e se estão ligadas. Quem tem acesso é definido pelo plano (Administração &gt; Planos).</p>
        </div>
        <ul className="divide-y divide-line">
          {actions.map((a) => (
            <li key={a.id} className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium">{a.name}</p>
                <Switch checked={a.enabled} onChange={(v) => saveAction({ ...a, enabled: v })} label={`${a.name} ligada`} />
              </div>
              <p className="text-sm text-muted">{a.description}</p>
              <div className="flex items-center gap-2">
                <Input type="number" min={0} defaultValue={a.credit_cost} className="w-24 font-mono" aria-label={`Créditos por uso: ${a.name}`}
                  onBlur={(e) => { const n = Math.max(0, Math.round(Number(e.target.value) || 0)); if (n !== a.credit_cost) saveAction({ ...a, credit_cost: n }); }} />
                <span className="text-sm text-muted">créditos por uso</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
