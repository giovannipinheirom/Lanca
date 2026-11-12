import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Copy, Plus, Trash2 } from "lucide-react";
import { useApp } from "../../state/appContext";
import { backend } from "../../lib/backend";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import type { PaymentEvent, PaymentProduct, PaymentProvider, ToolId } from "../../lib/types";
import { errorMessage, formatDateTime } from "../../lib/utils";
import { Badge, Button, Card, Field, Input, Modal, Select } from "../../components/ui";

const PROVIDERS: { id: PaymentProvider; name: string }[] = [
  { id: "hotmart", name: "Hotmart" },
  { id: "kiwify", name: "Kiwify" },
  { id: "ticto", name: "Ticto" },
  { id: "stripe", name: "Stripe (cartão e Pix)" },
  { id: "outro", name: "Outro (Doppus, n8n, Make...)" },
];

type Draft = Omit<PaymentProduct, "id"> & { id?: string };
const empty: Draft = { provider: "hotmart", external_product_id: "", label: "", grant_type: "plan", grant_value: "premium", credits: 0, active: true };

function ProductForm({ initial, onClose, onSaved }: { initial: Draft; onClose: () => void; onSaved: () => void }) {
  const { plans, toolById } = useApp();
  const [p, setP] = useState<Draft>(initial);
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setP((x) => ({ ...x, [k]: v }));

  async function save() {
    if (!p.external_product_id.trim()) return toast.error("Informe o ID do produto na plataforma de pagamento");
    setSaving(true);
    try {
      await backend.adminSavePaymentProduct({ ...p, external_product_id: p.external_product_id.trim(), grant_value: p.grant_type === "credits" || p.grant_type === "kit" ? null : p.grant_value });
      toast.success("Produto salvo");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={p.id ? "Editar produto" : "Novo produto"} footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button onClick={save} loading={saving}>Salvar</Button></>}>
      <div className="space-y-4">
        <Field label="Plataforma de pagamento">
          <Select value={p.provider} onChange={(e) => set("provider", e.target.value as PaymentProvider)}>
            {PROVIDERS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </Select>
        </Field>
        <Field label={p.provider === "stripe" ? "ID do preço (price_...)" : "ID do produto"} hint={p.provider === "stripe" ? "No Stripe: Catálogo de produtos > o produto > Preços > copie o ID (price_...)." : "O código do produto na Hotmart/Kiwify/Ticto."}><Input value={p.external_product_id} onChange={(e) => set("external_product_id", e.target.value)} /></Field>
        <Field label="Nome interno"><Input placeholder="Ex.: Thumbs Virais R$ 47" value={p.label} onChange={(e) => set("label", e.target.value)} /></Field>
        <Field label="A compra libera">
          <Select value={p.grant_type} onChange={(e) => {
            const g = e.target.value as Draft["grant_type"];
            setP((x) => ({ ...x, grant_type: g, grant_value: g === "plan" ? plans[0]?.id ?? null : g === "tool" ? "criativos" : null }));
          }}>
            <option value="plan">Um plano (assinatura)</option>
            <option value="tool">Uma ferramenta avulsa</option>
            <option value="credits">Pacote de créditos</option>
            <option value="kit">Kit de 3 ofertas da semana (order bump)</option>
          </Select>
        </Field>
        {p.grant_type === "plan" && (
          <Field label="Plano">
            <Select value={p.grant_value ?? ""} onChange={(e) => set("grant_value", e.target.value)}>
              {plans.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </Select>
          </Field>
        )}
        {p.grant_type === "plan" && (
          <Field label="Pagamento único que vale (meses)" hint="Para o plano anual no Pix: 12. Vazio = assinatura mensal (renova a cada cobrança).">
            <Input type="number" min={1} max={36} value={p.months ?? ""} onChange={(e) => set("months", e.target.value ? Math.max(1, Math.min(36, Number(e.target.value))) : null)} placeholder="Mensal" />
          </Field>
        )}
        {p.grant_type === "tool" && (
          <Field
            label="Ferramenta"
            hint={`Libera só esta ferramenta e soma ${toolById(p.grant_value as ToolId)?.included_credits ?? 0} créditos (na renovação, completa até esse limite). Os créditos inclusos se ajustam na aba Ferramentas.`}
          >
            <Select value={p.grant_value ?? ""} onChange={(e) => set("grant_value", e.target.value)}>
              {MENU_ORDER.map((id) => <option key={id} value={id}>{TOOL_META[id].menuLabel}</option>)}
            </Select>
          </Field>
        )}
        {p.grant_type === "credits" && (
          <Field label="Quantidade de créditos" hint="Use a mesma quantidade do pacote de recarga (aba Planos). Serve também para order bump de créditos."><Input type="number" min={1} value={p.credits} onChange={(e) => set("credits", Number(e.target.value))} /></Field>
        )}
      </div>
    </Modal>
  );
}

export default function PaymentsAdmin() {
  const { plans, tools, creditPacks, toolById } = useApp();
  const [products, setProducts] = useState<PaymentProduct[]>([]);
  const [events, setEvents] = useState<PaymentEvent[]>([]);
  const [editing, setEditing] = useState<Draft | null>(null);

  const load = () => {
    backend.adminListPaymentProducts().then(setProducts).catch((e) => toast.error(errorMessage(e)));
    backend.adminListPaymentEvents().then(setEvents).catch(() => {});
  };
  useEffect(load, []);

  const describe = (p: PaymentProduct) =>
    p.grant_type === "plan" ? `Plano ${plans.find((x) => x.id === p.grant_value)?.name ?? p.grant_value}`
    : p.grant_type === "tool" ? `Ferramenta ${TOOL_META[p.grant_value as ToolId]?.menuLabel ?? p.grant_value} + ${toolById(p.grant_value as ToolId)?.included_credits ?? 0} créditos`
    : `${p.credits} créditos`;

  async function remove(p: PaymentProduct) {
    if (!confirm("Remover este produto?")) return;
    try {
      await backend.adminDeletePaymentProduct(p.id);
      load();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  // O que falta para o funil vender sozinho: links de checkout e produtos cadastrados aqui
  const active = products.filter((p) => p.active);
  const sold = (type: PaymentProduct["grant_type"], value: string | null, credits = 0) =>
    active.some((p) => p.grant_type === type && (type === "credits" ? p.credits === credits : p.grant_value === value));
  const live = tools.filter((t) => t.enabled && !t.coming_soon);
  const paidPlans = plans.filter((p) => p.active && p.price_cents > 0);
  const packs = creditPacks.filter((c) => c.active);
  const todo = [
    ...live.filter((t) => !t.checkout_url).map((t) => `${t.name}: falta o link de compra avulsa (aba Ferramentas)`),
    ...live.filter((t) => t.checkout_url && !sold("tool", t.id)).map((t) => `${t.name}: falta cadastrar o produto aqui (A compra libera: Uma ferramenta)`),
    ...live.filter((t) => t.checkout_url && !t.included_credits).map((t) => `${t.name}: a compra avulsa não dá créditos, o cliente não vai conseguir gerar`),
    ...paidPlans.filter((p) => !p.checkout_url).map((p) => `Plano ${p.name}: falta o link de compra (aba Planos)`),
    ...paidPlans.filter((p) => !sold("plan", p.id)).map((p) => `Plano ${p.name}: falta cadastrar o produto aqui`),
    ...packs.filter((c) => !c.checkout_url).map((c) => `${c.name}: falta o link de compra (aba Planos > Pacotes)`),
    ...packs.filter((c) => !sold("credits", null, c.credits)).map((c) => `${c.name}: falta um produto de ${c.credits} créditos aqui`),
  ];

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <p className="flex items-center gap-2 font-display font-semibold">
          {todo.length ? <AlertTriangle className="size-4 text-warning" /> : <CheckCircle2 className="size-4 text-success" />}
          {todo.length ? `Pendências do funil (${todo.length})` : "Funil pronto: tudo tem link de compra e produto cadastrado"}
        </p>
        {todo.length > 0 && (
          <ul className="mt-2 max-h-48 list-disc space-y-0.5 overflow-y-auto pl-5 text-sm text-muted">
            {todo.map((t) => <li key={t}>{t}</li>)}
          </ul>
        )}
      </Card>

      <Card className="p-5">
        <p className="font-display font-semibold">Como funciona</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Cadastre abaixo cada produto que você vende e o que ele libera. Order bump e upsell da plataforma também são produtos: cadastre cada um.</li>
          <li>Na plataforma de pagamento, cadastre o webhook com o endereço correspondente.</li>
          <li>Quando a venda for aprovada, a conta do cliente é criada (ele recebe um convite por e-mail) e o acesso é liberado. Reembolso ou cancelamento retiram o acesso.</li>
        </ol>
        <div className="mt-4 space-y-2">
          {PROVIDERS.map((p) => (
            <div key={p.id} className="flex items-center gap-2">
              <span className="w-20 shrink-0 text-xs font-medium">{p.name.split(" ")[0]}</span>
              <code className="min-w-0 flex-1 truncate rounded-lg bg-surface-2 px-3 py-2 text-xs">{backend.webhookUrl(p.id)}</code>
              <button
                onClick={() => navigator.clipboard.writeText(backend.webhookUrl(p.id)).then(() => toast.success("Endereço copiado"))}
                className="rounded-lg p-2 text-muted hover:bg-surface-2"
                aria-label={`Copiar webhook ${p.name}`}
              >
                <Copy className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Troque SEU_WEBHOOK_TOKEN pelo valor definido em WEBHOOK_TOKEN nas variáveis das Edge Functions do Supabase.</p>
      </Card>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Produtos</h2>
          <Button onClick={() => setEditing(empty)}><Plus className="size-4" /> Novo produto</Button>
        </div>
        <Card className="overflow-x-auto">
          {products.length === 0 ? (
            <p className="p-5 text-sm text-muted">Nenhum produto cadastrado.</p>
          ) : (
            <table className="w-full min-w-[560px] text-sm">
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3"><Badge>{p.provider}</Badge></td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{p.label || p.external_product_id}</p>
                      <p className="text-xs text-muted">ID {p.external_product_id}</p>
                    </td>
                    <td className="px-4 py-3">{describe(p)}</td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => setEditing(p)}>Editar</Button>
                      <Button size="sm" variant="danger" className="ml-1" onClick={() => remove(p)} aria-label="Remover"><Trash2 className="size-3.5" /></Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      <div>
        <h2 className="mb-3 font-display text-lg font-bold">Últimas notificações recebidas</h2>
        <Card className="overflow-x-auto">
          {events.length === 0 ? (
            <p className="p-5 text-sm text-muted">Nenhuma notificação ainda.</p>
          ) : (
            <table className="w-full min-w-[640px] text-sm">
              <tbody>
                {events.map((e) => (
                  <tr key={e.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3 text-muted">{formatDateTime(e.created_at)}</td>
                    <td className="px-4 py-3">{e.provider} · {e.event}</td>
                    <td className="px-4 py-3">{e.email}</td>
                    <td className="px-4 py-3"><Badge tone={e.status === "processed" ? "success" : e.status === "error" ? "danger" : e.status === "duplicate" ? "warning" : "neutral"}>{e.status}</Badge></td>
                    <td className="px-4 py-3 text-xs text-muted">{e.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>

      {editing && <ProductForm initial={editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}
