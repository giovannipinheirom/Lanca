import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Check, Coins, ExternalLink, KeyRound, Moon, Sun, Trash2 } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { TOOL_META } from "../lib/catalog";
import { toolCreditsLine, toolPrice } from "../lib/offers";
import type { ApiKeyInfo, LedgerEntry, Provider } from "../lib/types";
import { checkoutLink, cn, errorMessage, formatDate, formatDateTime, formatMoney } from "../lib/utils";
import { Badge, Button, Card, Field, Input, Modal, Odometer, PageHeader, Select, Tabs } from "../components/ui";

type Tab = "perfil" | "plano" | "api" | "aparencia";

function ProfileTab() {
  const { profile, refresh } = useApp();
  const [name, setName] = useState(profile?.full_name ?? "");
  const [saving, setSaving] = useState(false);
  async function save() {
    setSaving(true);
    try {
      await backend.updateMyProfile({ full_name: name.trim() });
      await refresh();
      toast.success("Perfil atualizado");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <Card className="max-w-xl space-y-4 p-6">
      <Field label="Nome"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="E-mail" hint="Para trocar o e-mail, fale com o suporte."><Input value={profile?.email ?? ""} disabled /></Field>
      <Field label="Cliente desde"><Input value={profile ? formatDate(profile.created_at) : ""} disabled /></Field>
      <Button onClick={save} loading={saving}>Salvar</Button>
    </Card>
  );
}

// Cancelar em 1 clique (briefing de 12/11/2026, §4): botão e uma confirmação. O motivo é opcional e não trava nada.
const CANCEL_REASONS = ["Ficou caro", "Não usei o suficiente", "Faltou algum recurso", "Já achei minha oferta", "Vou usar outra ferramenta", "Outro motivo"];

function CancelSubscription() {
  const { profile, refresh } = useApp();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!profile || profile.plan_id === "free") return null;
  if (profile.plan_cancel_at) {
    return <p className="mt-3 text-sm text-muted">Assinatura cancelada. Seu acesso continua até {formatDate(profile.plan_cancel_at)}.</p>;
  }
  async function confirm() {
    setBusy(true);
    try {
      const r = await backend.cancelSubscription(reason || undefined);
      await refresh();
      setOpen(false);
      toast.success(r.access_until ? `Assinatura cancelada. Seu acesso continua até ${formatDate(r.access_until)}.` : "Assinatura cancelada.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button size="sm" variant="ghost" className="mt-3 text-muted" onClick={() => setOpen(true)}>Cancelar assinatura</Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Cancelar assinatura?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>Manter</Button>
            <Button variant="danger" loading={busy} onClick={confirm}>Cancelar assinatura</Button>
          </div>
        }
      >
        <p className="text-sm text-muted">Nada é cobrado de novo. Você continua com acesso até o fim do período que já pagou, e pode voltar quando quiser.</p>
        <Field label="Por que está cancelando? (opcional)" className="mt-4">
          <Select value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Prefiro não dizer</option>
            {CANCEL_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </Select>
        </Field>
      </Modal>
    </>
  );
}

function PlanTab() {
  const { profile, plan, plans, tools, access, creditPacks } = useApp();
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  useEffect(() => { backend.listMyLedger().then(setLedger).catch(() => {}); }, []);
  const sellable = plans.filter((p) => p.active && p.id !== "free");
  const live = tools.filter((t) => t.enabled && !t.coming_soon);
  // Ferramentas liberadas fora do plano (compra avulsa ou pelo suporte)
  const ownTools = profile?.role === "admin" ? [] : live.filter((t) => access[t.id]?.status === "full" && !plan?.tools.includes(t.id));
  // Upsell: ferramentas que o cliente ainda não tem e que têm link de compra
  const upsell = live.filter((t) => access[t.id] && access[t.id].status !== "full" && t.checkout_url);
  const packs = creditPacks.filter((c) => c.active && c.checkout_url);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <p className="text-xs text-muted font-mono">Plano atual</p>
          <p className="mt-1 font-display text-2xl font-bold">{plan?.name ?? "Teste"}</p>
          <p className="mt-1 text-sm text-muted">{plan?.description}</p>
          {profile?.plan_paid_until && (
            <p className="mt-2 font-mono text-xs text-muted">Pago até {formatDate(profile.plan_paid_until)} · os créditos são repostos a cada 30 dias</p>
          )}
          {profile?.stripe_customer_id && (
            <Button size="sm" variant="outline" className="mt-3" onClick={async () => {
              try { window.location.href = await backend.openBillingPortal(window.location.href); } catch (e) { toast.error(errorMessage(e)); }
            }}>
              Cartão e faturas
            </Button>
          )}
          <CancelSubscription />
          {ownTools.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted">Ferramentas avulsas:</span>
              {ownTools.map((t) => <Badge key={t.id} tone="success">{t.name}</Badge>)}
            </div>
          )}
        </Card>
        <Card className="p-5">
          <p className="text-xs text-muted font-mono">Créditos</p>
          {plan?.byok ? (
            <>
              <p className="mt-1 font-display text-2xl font-bold">Ilimitado</p>
              <p className="mt-1 text-sm text-muted">Seu plano usa sua própria chave de API: você paga direto ao provedor só o que usar.</p>
            </>
          ) : (
            <>
              <p className="mt-1 font-mono text-3xl tabular"><Odometer value={profile?.credits ?? 0} /></p>
              <p className="mt-1 text-sm text-muted">Cada uso de IA consome créditos (o custo aparece na tela de cada ferramenta). Os créditos do mês são repostos na renovação.</p>
              {packs.length > 0 && (
                <Button size="sm" variant="soft" className="mt-3" onClick={() => document.getElementById("recarga")?.scrollIntoView({ behavior: "smooth" })}>
                  <Coins className="size-3.5" /> Recarregar créditos
                </Button>
              )}
            </>
          )}
        </Card>
      </div>

      {!plan?.byok && packs.length > 0 && (
        <div id="recarga" className="scroll-mt-20">
          <h2 className="mb-3 font-display text-lg font-bold">Recarregar créditos</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {packs.map((c) => (
              <Card key={c.id} className={cn("relative flex flex-col p-5", c.highlight && "border-primary")}>
                {c.highlight && <Badge tone="brand" className="absolute top-4 right-4">Mais vendido</Badge>}
                <p className="font-display font-semibold">{c.name}</p>
                <p className="mt-2 font-mono text-2xl tabular">{c.credits.toLocaleString("pt-BR")} <span className="text-base text-muted">créditos</span></p>
                <p className="mt-1 flex-1 text-sm text-muted">{formatMoney(c.price_cents)} · pagamento único, os créditos não expiram</p>
                <a href={checkoutLink(c.checkout_url!, profile, "recarga")} target="_blank" rel="noreferrer" className="mt-4">
                  <Button variant={c.highlight ? "brand" : "outline"} className="w-full">Comprar <ExternalLink className="size-4" /></Button>
                </a>
              </Card>
            ))}
          </div>
        </div>
      )}

      {sellable.length > 0 && (
        <div>
          <h2 className="mb-3 font-display text-lg font-bold">Planos</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sellable.map((p) => {
              const current = p.id === plan?.id;
              return (
                <Card key={p.id} className={cn("relative flex flex-col p-6", p.highlight && "border-primary")}>
                  {p.highlight && <Badge tone="brand" className="absolute top-4 right-4">Mais popular</Badge>}
                  <p className="font-display text-lg font-bold">{p.name}</p>
                  <p className="mt-1 text-sm text-muted">{p.description}</p>
                  <p className="mt-4 font-mono text-3xl tabular">{formatMoney(p.price_cents)}<span className="text-base text-muted">/mês</span></p>
                  {p.annual_price_cents ? <p className="mt-1 text-sm text-muted">ou {formatMoney(p.annual_price_cents)} por ano</p> : null}
                  <ul className="mt-4 flex-1 space-y-2 text-sm">
                    {(() => {
                      const n = live.filter((t) => p.tools.includes(t.id)).length;
                      // Lança Radar: as ferramentas entram com 1 uso grátis cada, não liberadas
                      if (p.credits_unlock) return <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> 1 uso grátis de cada ferramenta de IA, e o Editor de Vídeo liberado</li>;
                      return <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> {n >= live.length ? `As ${live.length} ferramentas sem cadeado` : `${n} ${n === 1 ? "ferramenta" : "ferramentas"}`}</li>;
                    })()}
                    {(p.tools as string[]).includes("analise") && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Fluxo da oferta com análise e modelagem por IA</li>}
                    {(p.tools as string[]).includes("consultor") && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Consultor (continuar, matar ou escalar) e aprendizados</li>}
                    {p.radar && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Radar de ofertas inteiro, atualizado 2x por semana</li>}
                    {p.byok ? (
                      <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Uso ilimitado com sua chave de API</li>
                    ) : (
                      p.monthly_credits > 0 && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Sem precisar de API: {p.monthly_credits.toLocaleString("pt-BR")} créditos/mês</li>
                    )}
                  </ul>
                  {current ? (
                    <Button variant="outline" disabled className="mt-5">Seu plano</Button>
                  ) : p.checkout_url ? (
                    <a href={checkoutLink(p.checkout_url, profile, "planos")} target="_blank" rel="noreferrer" className="mt-5">
                      <Button variant={p.highlight ? "brand" : "primary"} className="w-full">Assinar <ExternalLink className="size-4" /></Button>
                    </a>
                  ) : (
                    <Button variant="outline" disabled className="mt-5">Link de compra não configurado</Button>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {upsell.length > 0 && (
        <div>
          <h2 className="mb-1 font-display text-lg font-bold">Libere mais ferramentas</h2>
          <p className="mb-3 text-sm text-muted">Compre só a ferramenta de que precisa. Cada uma já vem com créditos para usar.</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {upsell.map((t) => {
              const meta = TOOL_META[t.id];
              const Icon = meta.icon;
              const credits = toolCreditsLine(t);
              return (
                <Card key={t.id} className="flex flex-col p-5">
                  <div className="flex items-center gap-3">
                    <Icon className="size-6 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-display font-semibold">{t.name}</p>
                      <p className="text-xs text-muted">{toolPrice(t)}</p>
                    </div>
                  </div>
                  <p className="mt-3 flex-1 text-sm text-muted">{t.pitch || t.description}</p>
                  {credits && <p className="mt-2 flex items-center gap-1.5 text-xs"><Coins className="size-3.5 text-muted" /> {credits}</p>}
                  <div className="mt-4 flex gap-2">
                    <a href={checkoutLink(t.checkout_url!, profile, "loja")} target="_blank" rel="noreferrer" className="flex-1">
                      <Button size="sm" className="w-full">Liberar <ExternalLink className="size-3.5" /></Button>
                    </a>
                    <Link to={meta.path}><Button size="sm" variant="ghost">Ver</Button></Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <h2 className="mb-3 font-display text-lg font-bold">Extrato de créditos</h2>
        <Card className="overflow-hidden">
          {ledger.length === 0 ? (
            <p className="p-5 text-sm text-muted">Nenhuma movimentação ainda.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id} className="border-b border-line last:border-0">
                    <td className="px-5 py-3 text-muted">{formatDateTime(l.created_at)}</td>
                    <td className="px-5 py-3">{l.reason}</td>
                    <td className={cn("px-5 py-3 text-right font-medium", l.delta >= 0 ? "text-success" : "text-danger")}>
                      {l.delta > 0 ? "+" : ""}{l.delta}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </div>
  );
}

const PROVIDERS: { id: Provider; name: string; hint: string; url: string }[] = [
  { id: "google", name: "Google (Gemini / Nano Banana / Veo)", hint: "Começa com AIza…", url: "https://aistudio.google.com/apikey" },
  { id: "openai", name: "OpenAI (GPT / GPT Image)", hint: "Começa com sk-…", url: "https://platform.openai.com/api-keys" },
];

function ApiTab() {
  const { plan } = useApp();
  const [keys, setKeys] = useState<ApiKeyInfo[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => backend.listMyKeys().then(setKeys).catch(() => {});
  useEffect(() => { load(); }, []);

  async function save(p: Provider) {
    setBusy(p);
    try {
      await backend.saveKey(p, drafts[p] ?? "");
      setDrafts((d) => ({ ...d, [p]: "" }));
      await load();
      toast.success("Chave conectada");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function remove(p: Provider) {
    if (!confirm("Remover esta chave?")) return;
    setBusy(p);
    try {
      await backend.deleteKey(p);
      await load();
      toast.success("Chave removida");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="max-w-2xl space-y-4">
      <Card className={cn("p-5 text-sm", plan?.byok ? "border-primary/30 bg-primary/5" : "")}>
        {plan?.byok ? (
          <p><strong>Seu plano usa sua própria chave de API.</strong> Conecte pelo menos a chave do Google para gerar imagens, textos e vídeos. Você paga direto ao provedor só o que usar.</p>
        ) : (
          <p className="text-muted">Seu plano já inclui créditos, então não é preciso chave de API. Se mudar para um plano com chave própria, conecte-a aqui.</p>
        )}
        <p className="mt-2 text-xs text-muted">A chave é guardada cifrada no servidor e nunca volta para o navegador: aqui você vê só os 4 últimos caracteres.</p>
      </Card>

      {PROVIDERS.map((p) => {
        const saved = keys.find((k) => k.provider === p.id);
        return (
          <Card key={p.id} className="p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 font-medium"><KeyRound className="size-4 text-muted" /> {p.name}</p>
              {saved ? <Badge tone="success">Conectada ••••{saved.last4}</Badge> : <Badge>Não conectada</Badge>}
            </div>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Input
                type="password"
                placeholder={saved ? "Cole uma nova chave para trocar" : p.hint}
                value={drafts[p.id] ?? ""}
                onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                autoComplete="off"
              />
              <Button onClick={() => save(p.id)} loading={busy === p.id} disabled={!drafts[p.id]}>Salvar</Button>
              {saved && (
                <Button variant="danger" onClick={() => remove(p.id)} disabled={busy === p.id} aria-label="Remover chave"><Trash2 className="size-4" /></Button>
              )}
            </div>
            <a href={p.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline">
              Onde pegar minha chave <ExternalLink className="size-3" />
            </a>
          </Card>
        );
      })}
    </div>
  );
}

function AppearanceTab() {
  const { theme, setTheme } = useApp();
  return (
    <Card className="max-w-xl p-6">
      <p className="mb-3 text-sm font-medium">Tema</p>
      <div className="grid grid-cols-2 gap-3">
        {(["light", "dark"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTheme(t)}
            className={cn("flex items-center gap-2 rounded-xl border p-4 text-sm", theme === t ? "border-primary bg-primary/5 text-primary" : "border-line")}
          >
            {t === "light" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            {t === "light" ? "Claro" : "Escuro"}
          </button>
        ))}
      </div>
    </Card>
  );
}

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const tab = (["perfil", "plano", "api", "aparencia"].includes(params.get("aba") ?? "") ? params.get("aba") : "perfil") as Tab;
  return (
    <div>
      <PageHeader title="Configurações" subtitle="Sua conta, plano, créditos e chaves de API." />
      <Tabs<Tab>
        value={tab}
        onChange={(v) => setParams({ aba: v })}
        className="mb-6"
        items={[
          { value: "perfil", label: "Perfil" },
          { value: "plano", label: "Plano e créditos" },
          { value: "api", label: "Chaves de API" },
          { value: "aparencia", label: "Aparência" },
        ]}
      />
      {tab === "perfil" && <ProfileTab />}
      {tab === "plano" && <PlanTab />}
      {tab === "api" && <ApiTab />}
      {tab === "aparencia" && <AppearanceTab />}
    </div>
  );
}
