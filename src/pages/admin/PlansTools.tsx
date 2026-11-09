import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useApp } from "../../state/appContext";
import { backend } from "../../lib/backend";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import type { CreditPack, Plan, Tool, ToolId } from "../../lib/types";
import type { CostAssumptions } from "../../lib/offers";
import { EXTRA_ACTION_LABEL, apiCostBRL, cheapestCredit, creditsLabel, lossRisk, marginRows, worstRow } from "../../lib/offers";
import { useCostAssumptions } from "../../state/costs";
import { CostOverview, MarginTable } from "./Margins";
import { cn, errorMessage, formatMoney } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Modal, Switch, Textarea } from "../../components/ui";

const reais = (cents: number | null) => ((cents ?? 0) / 100).toString();
const cents = (v: string) => Math.round(Number(v.replace(",", ".")) * 100) || 0;

const emptyPlan: Plan = {
  id: "", name: "", description: "", price_cents: 0, byok: false, radar: false, initial_credits: 0, monthly_credits: 0,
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
        <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2 sm:col-span-2">
          <div>
            <p className="text-sm font-medium">Inclui o radar de ofertas inteiro</p>
            <p className="text-xs text-muted">Os outros planos veem o radar desfocado, só com a data da última atualização.</p>
          </div>
          <Switch checked={!!p.radar} onChange={(v) => set("radar", v)} label="Radar" />
        </div>
        {!p.byok && (
          <>
            <Field label="Créditos ao entrar no plano"><Input type="number" value={p.initial_credits} onChange={(e) => set("initial_credits", Number(e.target.value))} /></Field>
            <Field label="Créditos a cada renovação"><Input type="number" value={p.monthly_credits} onChange={(e) => set("monthly_credits", Number(e.target.value))} /></Field>
            <div className="sm:col-span-2">
              <MarginTable credits={p.monthly_credits} priceCents={cents(price)} only={p.tools} title={`Por mês: ${creditsLabel(p.monthly_credits)} por ${formatMoney(cents(price))}`} />
              {p.initial_credits > p.monthly_credits && <p className="mt-1 text-xs text-warning">No primeiro mês o cliente recebe {creditsLabel(p.initial_credits)}: a margem desse mês é menor.</p>}
            </div>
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
  const { plans, refresh, tools } = useApp();
  const [a] = useCostAssumptions();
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
            <WorstMarginLine credits={p.byok ? 0 : p.monthly_credits} priceCents={p.price_cents} tools={tools} only={p.tools} a={a} />
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing({ plan: p, isNew: false })}><Pencil className="size-3.5" /> Editar</Button>
              {p.id !== "free" && <Button size="sm" variant="danger" onClick={() => remove(p)}><Trash2 className="size-3.5" /></Button>}
            </div>
          </Card>
        ))}
      </div>
      {editing && <PlanForm plan={editing.plan} isNew={editing.isNew} onClose={() => setEditing(null)} />}
      <CreditPacksAdmin />
    </div>
  );
}

type PackDraft = Omit<CreditPack, "id"> & { id?: string };
const emptyPack: PackDraft = { name: "", credits: 100, price_cents: 0, checkout_url: null, highlight: false, active: true, sort: 10 };
// Referência para o admin não vender crédito avulso mais barato que o plano
const packPriceHint = (plans: Plan[]) => {
  const best = plans.filter((p) => p.active && !p.byok && p.monthly_credits > 0 && p.price_cents > 0)
    .map((p) => p.price_cents / p.monthly_credits).sort((a, b) => a - b)[0];
  return best ? `O crédito no plano mais vantajoso sai por ${formatMoney(best)}. Cobre mais caro aqui para o plano continuar sendo a melhor compra.` : "";
};

function PackForm({ pack, onClose, onSaved }: { pack: PackDraft; onClose: () => void; onSaved: () => void }) {
  const { plans } = useApp();
  const [c, setC] = useState<PackDraft>(pack);
  const [price, setPrice] = useState(reais(pack.price_cents));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof PackDraft>(k: K, v: PackDraft[K]) => setC((x) => ({ ...x, [k]: v }));
  const unit = c.credits > 0 ? cents(price) / c.credits : 0;

  async function save() {
    if (!c.name.trim() || c.credits <= 0) return toast.error("Preencha o nome e a quantidade de créditos");
    setSaving(true);
    try {
      await backend.adminSaveCreditPack({ ...c, name: c.name.trim(), price_cents: cents(price), checkout_url: c.checkout_url || null });
      toast.success("Pacote salvo");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={c.id ? `Editar ${pack.name}` : "Novo pacote de créditos"} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} loading={saving}>Salvar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome"><Input placeholder="Ex.: Recarga M" value={c.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Créditos"><Input type="number" min={1} value={c.credits} onChange={(e) => set("credits", Number(e.target.value))} /></Field>
        <Field label="Preço (R$)" hint={unit ? `${formatMoney(unit)} por crédito` : undefined}><Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <Field label="Ordem"><Input type="number" value={c.sort} onChange={(e) => set("sort", Number(e.target.value))} /></Field>
        <Field label="Link de compra (checkout)" className="sm:col-span-2" hint="Sem link, o pacote não aparece para o cliente. Cadastre também o produto em Pagamentos como Pacote de créditos.">
          <Input placeholder="https://pay.hotmart.com/..." value={c.checkout_url ?? ""} onChange={(e) => set("checkout_url", e.target.value)} />
        </Field>
        <p className="text-xs text-muted sm:col-span-2">{packPriceHint(plans)}</p>
        <div className="sm:col-span-2"><MarginTable credits={c.credits} priceCents={cents(price)} /></div>
        <div className="flex items-center gap-6 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm"><Switch checked={c.active} onChange={(v) => set("active", v)} label="Ativo" /> Ativo</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={c.highlight} onChange={(v) => set("highlight", v)} label="Destaque" /> Destaque ("Mais vendido")</label>
        </div>
      </div>
    </Modal>
  );
}

function CreditPacksAdmin() {
  const { creditPacks, refresh, tools } = useApp();
  const [a] = useCostAssumptions();
  const [packs, setPacks] = useState<CreditPack[]>(creditPacks);
  const [editing, setEditing] = useState<PackDraft | null>(null);
  const load = () => {
    refresh().catch(() => {});
    backend.listCreditPacks().then(setPacks).catch((e) => toast.error(errorMessage(e)));
  };
  useEffect(load, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function remove(c: CreditPack) {
    if (!confirm(`Excluir o pacote ${c.name}?`)) return;
    try {
      await backend.adminDeleteCreditPack(c.id);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <div className="pt-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold">Pacotes de créditos (recarga)</h2>
          <p className="text-sm text-muted">Aparecem em Plano e créditos para quem não usa chave própria. Os créditos não expiram.</p>
        </div>
        <Button onClick={() => setEditing(emptyPack)}><Plus className="size-4" /> Novo pacote</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {packs.map((c) => (
          <Card key={c.id} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-lg font-bold">{c.name}</p>
              <div className="flex gap-1">
                {!c.active && <Badge tone="danger">Inativo</Badge>}
                {c.highlight && <Badge tone="brand">Destaque</Badge>}
                {!c.checkout_url && <Badge tone="warning">Sem link</Badge>}
              </div>
            </div>
            <p className="mt-2 font-display text-2xl font-bold">{formatMoney(c.price_cents)}</p>
            <p className="mt-1 text-sm text-muted">{c.credits.toLocaleString("pt-BR")} créditos · {formatMoney(c.price_cents / c.credits)} cada</p>
            <WorstMarginLine credits={c.credits} priceCents={c.price_cents} tools={tools} a={a} />
            <div className="mt-4 flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setEditing(c)}><Pencil className="size-3.5" /> Editar</Button>
              <Button size="sm" variant="danger" onClick={() => remove(c)}><Trash2 className="size-3.5" /></Button>
            </div>
          </Card>
        ))}
      </div>
      {editing && <PackForm pack={editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}

function ToolForm({ tool, onClose }: { tool: Tool; onClose: () => void }) {
  const { refresh, tools, plans, creditPacks } = useApp();
  const [t, setT] = useState<Tool>(tool);
  const [price, setPrice] = useState(reais(tool.price_cents));
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Tool>(k: K, v: Tool[K]) => setT((x) => ({ ...x, [k]: v }));
  // Margem com os valores do formulário (o preço e os créditos desta ferramenta entram na conta)
  const draft = { ...t, price_cents: cents(price) };
  const cheapest = cheapestCredit(tools.map((x) => (x.id === t.id ? draft : x)), plans, creditPacks);
  const [a] = useCostAssumptions();
  const risk = lossRisk(draft, cheapest?.value ?? null, a);
  const api = { use: apiCostBRL(t.id, "use", a), extra: apiCostBRL(t.id, "extra", a) };
  const extraLabel = EXTRA_ACTION_LABEL[t.id];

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
        <Field label="Créditos por uso de IA" hint={`Cada geração da ferramenta. Custo real ≈ ${formatMoney(api.use * 100)} por uso.`}>
          <Input type="number" min={0} value={t.credit_cost} onChange={(e) => set("credit_cost", Number(e.target.value))} />
        </Field>
        {extraLabel ? (
          <Field label={`Créditos por ação extra: ${extraLabel}`} hint={`Custo real ≈ ${formatMoney((api.extra ?? 0) * 100)} por ação.`}>
            <Input type="number" min={0} value={t.extra_credit_cost} onChange={(e) => set("extra_credit_cost", Number(e.target.value))} />
          </Field>
        ) : <div className="hidden sm:block" />}
        <Field label="Teste grátis (gerações)" hint="Quem está no modo Teste e ainda não comprou esta ferramenta. 0 = já aparece bloqueada.">
          <Input type="number" min={0} value={t.free_trials} onChange={(e) => set("free_trials", Number(e.target.value))} />
        </Field>
        <div className={cn("rounded-xl border p-3 text-xs sm:col-span-2", risk ? "border-danger/40 bg-danger/5 text-danger" : "border-line text-muted")}>
          {cheapest
            ? <>O crédito mais barato que você vende hoje sai por <strong>{formatMoney(cheapest.value)}</strong> ({cheapest.name}). </>
            : "Ainda não há preço de crédito definido (ferramentas, planos ou recargas). "}
          {risk
            ? <>Prejuízo provável: {risk.use ? `cada uso desta ferramenta deveria custar pelo menos ${creditsLabel(risk.use)}` : ""}{risk.use && risk.extra ? "; " : ""}{risk.extra ? `cada ação extra, pelo menos ${creditsLabel(risk.extra)}` : ""}.</>
            : cheapest ? "Com esses custos, cada uso se paga." : ""}
        </div>
        <p className="text-[11px] font-semibold tracking-wider text-muted uppercase sm:col-span-2">Venda avulsa (funil por ferramenta)</p>
        <Field label="Preço avulso (R$)"><Input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></Field>
        <Field label="Link de compra avulsa" hint="Aparece no cadeado, no teste grátis e na loja. O e-mail do cliente vai preenchido."><Input placeholder="https://pay.kiwify.com.br/..." value={t.checkout_url ?? ""} onChange={(e) => set("checkout_url", e.target.value)} /></Field>
        <Field
          label="Créditos inclusos na compra"
          hint={`Somados na compra e repostos a cada renovação.${t.credit_cost > 0 && t.included_credits > 0 ? ` Dá ≈ ${Math.floor(t.included_credits / t.credit_cost)} gerações.` : ""}`}
        >
          <Input type="number" min={0} value={t.included_credits} onChange={(e) => set("included_credits", Number(e.target.value))} />
        </Field>
        <div className="sm:col-span-2">
          <MarginTable credits={t.included_credits} priceCents={cents(price)} only={[t.id]} title={`Compra avulsa: ${creditsLabel(t.included_credits)} por ${formatMoney(cents(price))}`} />
        </div>
        <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2">
          <div>
            <p className="text-sm font-medium">Assinatura mensal</p>
            <p className="text-xs text-muted">Desligado: pagamento único (mostra sem "/mês").</p>
          </div>
          <Switch checked={t.recurring} onChange={(v) => set("recurring", v)} label="Assinatura mensal" />
        </div>
        <Field label="Texto de venda" hint="Aparece no cadeado e na loja. Vazio: usa a descrição curta." className="sm:col-span-2">
          <Textarea className="min-h-16" value={t.pitch} onChange={(e) => set("pitch", e.target.value)} />
        </Field>
        <div className="flex items-center gap-6 sm:col-span-2">
          <label className="flex items-center gap-2 text-sm"><Switch checked={t.enabled} onChange={(v) => set("enabled", v)} label="Ativa" /> Ativa</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={t.coming_soon} onChange={(v) => set("coming_soon", v)} label="Em breve" /> Mostrar como "Em breve"</label>
        </div>
      </div>
    </Modal>
  );
}

export function ToolsAdmin() {
  const { tools, plans, creditPacks } = useApp();
  const [a] = useCostAssumptions();
  const cheapest = cheapestCredit(tools, plans, creditPacks);
  const [editing, setEditing] = useState<Tool | null>(null);
  return (
    <div>
      <CostOverview />
      <p className="mb-4 text-sm text-muted">
        Defina o custo em créditos, as gerações grátis e a venda avulsa de cada ferramenta: preço, link, créditos inclusos e texto do cadeado.
        Quem compra uma ferramenta recebe só ela e os créditos dela; as outras aparecem como oferta dentro do app.
      </p>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] tracking-wider text-muted uppercase">
              <th className="px-4 py-3 font-semibold">Ferramenta</th>
              <th className="px-4 py-3 font-semibold">Créditos por uso</th>
              <th className="px-4 py-3 font-semibold">Teste grátis</th>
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
                  <td className="px-4 py-3">
                    {t.credit_cost}{EXTRA_ACTION_LABEL[t.id] ? <span className="text-xs text-muted"> · extra {t.extra_credit_cost}</span> : null}
                    {lossRisk(t, cheapest?.value ?? null, a) && <Badge tone="danger" className="ml-1">Prejuízo provável</Badge>}
                  </td>
                  <td className="px-4 py-3">{t.free_trials}</td>
                  <td className="px-4 py-3">
                    {formatMoney(t.price_cents)}{t.recurring ? "/mês" : ""} {!t.checkout_url && <span className="text-xs text-warning">(sem link)</span>}
                    <p className="text-xs text-muted">{t.included_credits} créditos inclusos</p>
                    <WorstMarginLine credits={t.included_credits} priceCents={t.price_cents ?? 0} tools={tools} only={[t.id]} a={a} />
                  </td>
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

// "Margem: 62% · pior caso Vídeos" para os cards de plano, recarga e a tabela de ferramentas
function WorstMarginLine({ credits, priceCents, tools, only, a }: { credits: number; priceCents: number; tools: Tool[]; only?: ToolId[]; a: CostAssumptions }) {
  if (credits <= 0 || priceCents <= 0) return null;
  const rows = marginRows(credits, priceCents, tools, a, only);
  const w = worstRow(rows);
  if (!w) return null;
  const best = rows.reduce((m, r) => Math.max(m, r.margin), -Infinity);
  const color = w.profit < 0 ? "text-danger" : w.margin < 0.3 ? "text-warning" : "text-success";
  return (
    <p className={cn("mt-1 text-xs font-medium", color)}>
      {Number.isFinite(w.margin)
        ? rows.length > 1
          ? `Margem de ${Math.round(w.margin * 100)}% a ${Math.round(best * 100)}% (pior: ${w.tool.name}${w.kind === "extra" ? " extra" : ""})`
          : `Margem de ${Math.round(w.margin * 100)}% se usar tudo`
        : `Prejuízo sem limite em ${w.tool.name}`}
    </p>
  );
}
