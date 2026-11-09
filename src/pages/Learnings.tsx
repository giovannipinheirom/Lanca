import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import type { Pattern } from "../lib/types";
import { cn, errorMessage } from "../lib/utils";
import { Badge, Button, Card, Field, PageHeader, Select, Spinner, Switch, Textarea } from "../components/ui";

type Filter = "todos" | "vitoria" | "fracasso";

// Aprendizados (seção 5, F6): o que ganhou e o que perdeu nas ofertas encerradas. Os padrões ativos entram nos
// prompts das ferramentas e das ações de IA. Os globais (sem dono) são escritos pelo admin e valem para todos.
export default function Learnings() {
  const { profile } = useApp();
  const isAdmin = profile?.role === "admin";
  const [list, setList] = useState<Pattern[] | null>(null);
  const [filter, setFilter] = useState<Filter>("todos");
  const [draft, setDraft] = useState({ tipo: "vitoria" as Pattern["tipo"], texto: "", global: false });
  const [saving, setSaving] = useState(false);

  useEffect(() => { backend.listPatterns().then(setList).catch(() => setList([])); }, []);

  const visible = useMemo(() => (list ?? []).filter((p) => filter === "todos" || p.tipo === filter), [list, filter]);
  const canEdit = (p: Pattern) => p.user_id === profile?.id || (p.user_id === null && isAdmin);

  async function add() {
    setSaving(true);
    try {
      const p = await backend.createPattern({ tipo: draft.tipo, texto: draft.texto, origem: draft.global ? "Admin" : "Manual", offer_id: null, global: draft.global });
      setList((l) => [p, ...(l ?? [])]);
      setDraft({ ...draft, texto: "" });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(p: Pattern) {
    setList((l) => l!.map((x) => (x.id === p.id ? { ...x, ativo: !p.ativo } : x)));
    try { await backend.updatePattern(p.id, { ativo: !p.ativo }); } catch (e) { toast.error(errorMessage(e)); }
  }

  const count = (t: Pattern["tipo"]) => (list ?? []).filter((p) => p.tipo === t && p.ativo).length;

  return (
    <div>
      <PageHeader
        eyebrow="Método"
        title="Aprendizados"
        subtitle="O que ganhou e o que perdeu nas suas ofertas. Os padrões ligados entram nos prompts das ferramentas, da análise, da modelagem e do consultor."
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex rounded-[var(--radius-control)] border border-line p-0.5" role="group" aria-label="Filtro">
              {([["todos", "Todos"], ["vitoria", `Ganhou · ${count("vitoria")}`], ["fracasso", `Perdeu · ${count("fracasso")}`]] as const).map(([v, label]) => (
                <button key={v} onClick={() => setFilter(v)} aria-pressed={filter === v} className={cn("h-8 rounded-[3px] px-3 text-sm", filter === v ? "bg-surface-2 text-fg" : "text-muted hover:text-fg")}>{label}</button>
              ))}
            </div>
          </div>
          {list === null ? (
            <div className="flex min-h-40 items-center justify-center"><Spinner /></div>
          ) : visible.length === 0 ? (
            <Card className="p-6 text-sm text-muted">
              Nenhum padrão ainda. Eles nascem do pós-mortem de cada oferta encerrada (aba Pós-mortem) ou podem ser escritos aqui.
            </Card>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface">
              {visible.map((p) => (
                <li key={p.id} className="flex flex-wrap items-start gap-3 p-4">
                  <Badge tone={p.tipo === "vitoria" ? "success" : "danger"}>{p.tipo === "vitoria" ? "ganhou" : "perdeu"}</Badge>
                  <div className="min-w-0 flex-1">
                    <p className={p.ativo ? "text-sm" : "text-sm text-muted line-through"}>{p.texto}</p>
                    <p className="mt-0.5 font-mono text-xs text-muted">
                      {p.user_id === null ? "global" : p.origem || "manual"}
                      {p.offer_id && <> · <Link to={`/ofertas/${p.offer_id}?aba=pos_mortem`} className="hover:underline">ver oferta</Link></>}
                      {" · "}{new Date(p.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                  {canEdit(p) && <Switch checked={p.ativo} onChange={() => toggle(p)} label={p.ativo ? "Desligar padrão" : "Ligar padrão"} />}
                </li>
              ))}
            </ul>
          )}
        </div>

        <Card className="h-fit space-y-4 p-5">
          <h3 className="font-display text-lg font-bold">Novo padrão</h3>
          <Field label="Tipo">
            <Select value={draft.tipo} onChange={(e) => setDraft({ ...draft, tipo: e.target.value as Pattern["tipo"] })}>
              <option value="vitoria">Ganhou (repetir)</option>
              <option value="fracasso">Perdeu (evitar)</option>
            </Select>
          </Field>
          <Field label="Padrão" hint="Concreto e testável. Ex.: bump de 30% a 50% do preço converte melhor que bump caro.">
            <Textarea value={draft.texto} maxLength={600} onChange={(e) => setDraft({ ...draft, texto: e.target.value })} className="min-h-24" />
          </Field>
          {isAdmin && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={draft.global} onChange={(e) => setDraft({ ...draft, global: e.target.checked })} className="size-4 accent-[var(--primary)]" />
              Global (vale para todos os clientes)
            </label>
          )}
          <Button className="w-full" onClick={add} loading={saving} disabled={draft.texto.trim().length < 3}>Salvar padrão</Button>
        </Card>
      </div>
    </div>
  );
}
