import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Search, Users } from "lucide-react";
import { useApp } from "../../state/appContext";
import { backend } from "../../lib/backend";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import type { AdminUser } from "../../lib/types";
import { cn, errorMessage, formatDate, initials } from "../../lib/utils";
import { Badge, Button, Card, EmptyState, Field, Input, Modal, Select, Spinner, Switch } from "../../components/ui";

function EditClient({ user, onClose, onSaved }: { user: AdminUser; onClose: () => void; onSaved: () => void }) {
  const { plans, profile: me, refresh } = useApp();
  const [planId, setPlanId] = useState(user.plan_id);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<void>, ok: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      onSaved();
      if (user.id === me?.id) await refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={user.full_name || user.email} wide>
      <div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field label="Plano" hint="Ao trocar, o cliente recebe os créditos iniciais do novo plano.">
            <Select value={planId} onChange={(e) => setPlanId(e.target.value)}>
              {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Button disabled={planId === user.plan_id} loading={busy} onClick={() => run(() => backend.adminSetPlan(user.id, planId), "Plano alterado")}>Trocar plano</Button>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Créditos: {user.credits.toLocaleString("pt-BR")}</p>
          <div className="grid gap-2 sm:grid-cols-[120px_1fr_auto]">
            <Input type="number" placeholder="+100 ou -50" value={delta} onChange={(e) => setDelta(e.target.value)} />
            <Input placeholder="Motivo (aparece no extrato)" value={reason} onChange={(e) => setReason(e.target.value)} />
            <Button
              disabled={!Number(delta)}
              loading={busy}
              onClick={() => run(async () => { await backend.adminAdjustCredits(user.id, Number(delta), reason); setDelta(""); setReason(""); }, "Créditos ajustados")}
            >
              Aplicar
            </Button>
          </div>
        </div>

        <div>
          <p className="mb-1 text-[11px] font-semibold tracking-wider text-muted uppercase">Ferramentas avulsas</p>
          <p className="mb-3 text-xs text-muted">Libere ferramentas fora do plano (ex.: compra de upsell). As do plano já ficam liberadas.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {MENU_ORDER.map((id) => {
              const inPlan = plans.find((p) => p.id === user.plan_id)?.tools.includes(id);
              return (
                <div key={id} className="flex items-center justify-between rounded-xl border border-line px-3 py-2 text-sm">
                  <span>{TOOL_META[id].menuLabel}</span>
                  {inPlan ? <Badge tone="brand">No plano</Badge> : (
                    <Switch
                      label={`Liberar ${TOOL_META[id].menuLabel}`}
                      checked={user.tools.includes(id)}
                      onChange={(v) => run(() => backend.adminSetUserTool(user.id, id, v), v ? "Ferramenta liberada" : "Ferramenta removida")}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          {user.id !== me?.id && (
            <>
              <Button
                variant={user.status === "active" ? "danger" : "soft"}
                loading={busy}
                onClick={() => run(() => backend.adminUpdateUser(user.id, { status: user.status === "active" ? "blocked" : "active" }), "Status alterado")}
              >
                {user.status === "active" ? "Bloquear acesso" : "Reativar acesso"}
              </Button>
              <Button
                variant="outline"
                loading={busy}
                onClick={() => run(() => backend.adminUpdateUser(user.id, { role: user.role === "admin" ? "user" : "admin" }), "Permissão alterada")}
              >
                {user.role === "admin" ? "Tirar de administrador" : "Tornar administrador"}
              </Button>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default function Clients() {
  const { plans } = useApp();
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [q, setQ] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [editing, setEditing] = useState<string | null>(null);

  const load = () => backend.adminListUsers().then(setUsers).catch((e) => toast.error(errorMessage(e)));
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => (users ?? []).filter((u) =>
    (planFilter === "all" || u.plan_id === planFilter) &&
    (u.email + " " + u.full_name).toLowerCase().includes(q.trim().toLowerCase()),
  ), [users, q, planFilter]);

  const editingUser = users?.find((u) => u.id === editing);

  if (!users) return <div className="flex justify-center py-16"><Spinner /></div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <Input className="pl-9" placeholder="Buscar por nome ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="sm:w-48" value={planFilter} onChange={(e) => setPlanFilter(e.target.value)}>
          <option value="all">Todos os planos</option>
          {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<Users className="size-5" />} title="Nenhum cliente encontrado" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[11px] tracking-wider text-muted uppercase">
                <th className="px-4 py-3 font-semibold">Cliente</th>
                <th className="px-4 py-3 font-semibold">Plano</th>
                <th className="px-4 py-3 font-semibold">Créditos</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Desde</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} onClick={() => setEditing(u.id)} className="cursor-pointer border-b border-line last:border-0 hover:bg-surface-2">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="bg-brand flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white">{initials(u.full_name || u.email)}</span>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{u.full_name} {u.role === "admin" && <Badge tone="brand">Admin</Badge>}</p>
                        <p className="truncate text-xs text-muted">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {plans.find((p) => p.id === u.plan_id)?.name ?? u.plan_id}
                    {u.tools.length > 0 && <span className="ml-1 text-xs text-muted">+{u.tools.length} avulsa(s)</span>}
                  </td>
                  <td className="px-4 py-3">{u.credits.toLocaleString("pt-BR")}</td>
                  <td className="px-4 py-3"><Badge tone={u.status === "active" ? "success" : "danger"}>{u.status === "active" ? "Ativo" : "Bloqueado"}</Badge></td>
                  <td className={cn("px-4 py-3 text-muted")}>{formatDate(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {editingUser && <EditClient user={editingUser} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}
