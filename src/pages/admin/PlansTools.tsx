import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useApp } from "../../state/app";
import { backend } from "../../lib/backend";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import type { Plan, Tool } from "../../lib/types";
import { errorMessage, formatMoney } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Modal, Switch, Textarea } from "../../components/ui";

const reais = (cents: number | null) => ((cents ?? 0) / 100).toString();
const cents = (v: string) => Math.round(Number(v.replace(",", ".")) * 100) || 0;

const emptyPlan: Plan = {
  id: "", name: "", description: "", price_cents: 0, byok: false, initial_credits: 0, monthly_credits: 0,
  tools: [...MENU_ORDER], checkout_url: null, highlight: false, active: true, sort: 10,
};

function PlanForm({ plan, isNew, onClose }: { plan: Plan; isNew: boolean; onClose: () => void }) {
  const { refresh } = useApp();
  const [p, setP] = useState<Plan>(plan);
  const [price, setPrice] = useState(reais(plan.price_cents));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Plan>(k: K, v: Plan[K]) => setP((x) => ({ ...x, [k]: v }));

  async function save() {
    const id = isNew ? p.id.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-") : p.id;
    if (!id || !p.name.trim()) return toast.error("Preencha o identificador e o nome");
    setSaving(true);
    try {
      await backend.adminSavePlan({ ...p, id, price_cents: cents(price), checkout_url: p.checkout_url || null });
      await refresh();
      toast.success("Plano salvo");
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={isNew ? "Novo plano" : `Editar plano ${plan.name}`} wide footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} loading={saving}>Salvar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Identificador" hint="Usado no webhook. Ex.: premium"><Input value={p.id} disabled={!isNew} onChange={(e) => set("id", e.target.value)} /></Field>
        <Field label="Nome"><Input value={p.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Descrição" className="sm:col-span-2"><Textarea className="min-h-16" value={p.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Preço mensal (R$)"><Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <Field label="Link de compra (checkout)"><Input placeholder="https://pay.hotmart.com/..." value={p.checkout_url ?? ""} onChange={(e) => set("checkout_url", e.target.value)} /></Field>
        <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2 sm:col-span-2">
          <div>
            <p className="text-sm font-medium">Cliente usa a própria chave de API (BYOK)</p>
            <p className="text-xs text-muted">Sem consumo de créditos. O cliente paga o uso direto ao Google/OpenAI.</p>
          </div>
          <Switch checked={p.byok} onChange={(v) => set("byok", v)} label="BYOK" />
        </div>
        {!p.byok && (
          <>
            <Field label="Créditos ao entrar no plano"><Input type="number" value={p.initial_credits} onChange={(e) => set("initial_credits", Number(e.target.value))} /></Field>
            <Field label="Créditos a cada renovação"><Input type="number" value={p.monthly_credits} onChange={(e) => set("monthly_credits", Number(e.target.value))} /></Field>
          </>
        )}
        <div className="sm:col-span-2">
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Ferramentas incluídas</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {MENU_ORDER.map((id) => (
              <label key={id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  className="accent-[var(--primary)]"
                  checked={p.tools.includes(id)}
                  onChange={(e) => set("tools", e.target.checked ? [...p.tools, id] : p.tools.filter((t) => t !== id))}
                />
                {TOOL_META[id].menuLabel}
              </label>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-6 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm"><Switch checked={p.active} onChange={(v) => set("active", v)} label="Ativo" /> Ativo</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={p.highlight} onChange={(v) => set("highlight", v)} label="Destaque" /> Destaque ("Mais popular")</label>
        </div>
      </div>
    </Modal>
  );
}

export function PlansAdmin() {
  const { plans, refresh } = useApp();
  const [editing, setEditing] = useState<{ plan: Plan; isNew: boolean } | null>(null);

  async function remove(p: Plan) {
    if (!confirm(`Excluir o plano ${p.name}?`)) return;
    try {
      await backend.adminDeletePlan(p.id);
      await refresh();
      toast.success("Plano excluído");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing({ plan: emptyPlan, isNew: true })}><Plus className="size-4" /> Novo plano</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.map((p) => (
          <Card key={p.id} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-lg font-bold">{p.name}</p>
                <p className="text-xs text-muted">id: {p.id}</p>
              </div>
              <div className="flex gap-1">
                {!p.active && <Badge tone="danger">Inativo</Badge>}
                {p.highlight && <Badge tone="brand">Destaque</Badge>}
                {p.byok && <Badge tone="warning">BYOK</Badge>}
              </div>
            </div>
            <p className="mt-3 font-display text-2xl font-bold">{formatMoney(p.price_cents)}<span className="text-sm font-normal text-muted">/mês</span></p>
            <p className="mt-2 text-sm text-muted">
              {p.tools.length} ferramentas · {p.byok ? "chave própria" : `${p.initial_credits} créditos iniciais, ${p.monthly_credits}/mês`}
            </p>
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing({ plan: p, isNew: false })}><Pencil className="size-3.5" /> Editar</Button>
              {p.id !== "free" && <Button size="sm" variant="danger" onClick={() => remove(p)}><Trash2 className="size-3.5" /></Button>}
            </div>
          </Card>
        ))}
      </div>
      {editing && <PlanForm plan={editing.plan} isNew={editing.isNew} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ToolForm({ tool, onClose }: { tool: Tool; onClose: () => void }) {
  const { refresh } = useApp();
  const [t, setT] = useState<Tool>(tool);
  const [price, setPrice] = useState(reais(tool.price_cents));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Tool>(k: K, v: Tool[K]) => setT((x) => ({ ...x, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      await backend.adminSaveTool({ ...t, price_cents: cents(price), checkout_url: t.checkout_url || null });
      await refresh();
      toast.success("Ferramenta salva");
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={`Editar ${tool.name}`} wide footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} loading={saving}>Salvar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome exibido"><Input value={t.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Descrição curta"><Input value={t.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Créditos por geração" hint="Só vale para planos com créditos."><Input type="number" min={0} value={t.credit_cost} onChange={(e) => set("credit_cost", Number(e.target.value))} /></Field>
        <Field label="Gerações grátis" hint="Para quem ainda não tem a ferramenta."><Input type="number" min={0} value={t.free_trials} onChange={(e) => set("free_trials", Number(e.target.value))} /></Field>
        <Field label="Preço avulso (R$)"><Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <Field label="Link de compra avulsa" hint="Aparece no cadeado para quem não tem acesso."><Input placeholder="https://pay.kiwify.com.br/..." value={t.checkout_url ?? ""} onChange={(e) => set("checkout_url", e.target.value)} /></Field>
        <div className="flex items-center gap-6 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm"><Switch checked={t.enabled} onChange={(v) => set("enabled", v)} label="Ativa" /> Ativa</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={t.coming_soon} onChange={(v) => set("coming_soon", v)} label="Em breve" /> Mostrar como "Em breve"</label>
        </div>
      </div>
    </Modal>
  );
}

export function ToolsAdmin() {
  const { tools } = useApp();
  const [editing, setEditing] = useState<Tool | null>(null);
  return (
    <div>
      <p className="mb-4 text-sm text-muted">Defina o custo em créditos, as gerações grátis e o link de venda avulsa de cada ferramenta (funil dentro da plataforma).</p>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] tracking-wider text-muted uppercase">
              <th className="px-4 py-3 font-semibold">Ferramenta</th>
              <th className="px-4 py-3 font-semibold">Créditos</th>
              <th className="px-4 py-3 font-semibold">Grátis</th>
              <th className="px-4 py-3 font-semibold">Avulsa</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {tools.map((t) => {
              const meta = TOOL_META[t.id];
              const Icon = meta.icon;
              return (
                <tr key={t.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-8 items-center justify-center rounded-lg text-white" style={{ background: meta.color }}><Icon className="size-4" /></span>
                      <div>
                        <p className="font-medium">{t.name}</p>
                        <p className="text-xs text-muted">Fase {meta.phase}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{t.credit_cost}</td>
                  <td className="px-4 py-3">{t.free_trials}</td>
                  <td className="px-4 py-3">{formatMoney(t.price_cents)} {!t.checkout_url && <span className="text-xs text-warning">(sem link)</span>}</td>
                  <td className="px-4 py-3">
                    {!t.enabled ? <Badge tone="danger">Desativada</Badge> : t.coming_soon ? <Badge>Em breve</Badge> : <Badge tone="success">Ativa</Badge>}
                  </td>
                  <td className="px-4 py-3 text-right"><Button size="sm" variant="outline" onClick={() => setEditing(t)}><Pencil className="size-3.5" /> Editar</Button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      {editing && <ToolForm tool={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
