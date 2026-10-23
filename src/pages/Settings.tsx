import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Check, Coins, ExternalLink, KeyRound, Moon, Sun, Trash2 } from "lucide-react";
import { useApp } from "../state/app";
import { backend } from "../lib/backend";
import type { ApiKeyInfo, LedgerEntry, Provider } from "../lib/types";
import { cn, errorMessage, formatDate, formatDateTime, formatMoney } from "../lib/utils";
import { Badge, Button, Card, Field, Input, PageHeader, Tabs } from "../components/ui";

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

function PlanTab() {
  const { profile, plan, plans } = useApp();
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  useEffect(() => { backend.listMyLedger().then(setLedger).catch(() => {}); }, []);
  const sellable = plans.filter((p) => p.active && p.id !== "free");

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <p className="text-xs font-semibold tracking-wider text-muted uppercase">Plano atual</p>
          <p className="mt-1 font-display text-2xl font-bold">{plan?.name ?? "Free"}</p>
          <p className="mt-1 text-sm text-muted">{plan?.description}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold tracking-wider text-muted uppercase">Créditos</p>
          {plan?.byok ? (
            <>
              <p className="mt-1 font-display text-2xl font-bold">Ilimitado</p>
              <p className="mt-1 text-sm text-muted">Seu plano usa sua própria chave de API: você paga direto ao provedor só o que usar.</p>
            </>
          ) : (
            <>
              <p className="mt-1 flex items-center gap-2 font-display text-2xl font-bold"><Coins className="size-5 text-warning" /> {profile?.credits.toLocaleString("pt-BR")}</p>
              <p className="mt-1 text-sm text-muted">Cada geração consome créditos conforme a ferramenta.</p>
            </>
          )}
        </Card>
      </div>

      {sellable.length > 0 && (
        <div>
          <h2 className="mb-3 font-display text-lg font-bold">Planos</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sellable.map((p) => {
              const current = p.id === plan?.id;
              return (
                <Card key={p.id} className={cn("relative flex flex-col p-6", p.highlight && "border-primary shadow-lg shadow-primary/10")}>
                  {p.highlight && <Badge tone="brand" className="absolute top-4 right-4">Mais popular</Badge>}
                  <p className="font-display text-lg font-bold">{p.name}</p>
                  <p className="mt-1 text-sm text-muted">{p.description}</p>
                  <p className="mt-4 font-display text-3xl font-bold">{formatMoney(p.price_cents)}<span className="text-sm font-normal text-muted">/mês</span></p>
                  <ul className="mt-4 flex-1 space-y-2 text-sm">
                    <li className="flex gap-2"><Check className="size-4 shrink-0 text-success" /> {p.tools.length} ferramentas liberadas</li>
                    {p.byok ? (
                      <li className="flex gap-2"><Check className="size-4 shrink-0 text-success" /> Uso ilimitado com sua chave de API</li>
                    ) : (
                      <li className="flex gap-2"><Check className="size-4 shrink-0 text-success" /> Sem precisar de API: {p.monthly_credits.toLocaleString("pt-BR")} créditos/mês</li>
                    )}
                  </ul>
                  {current ? (
                    <Button variant="outline" disabled className="mt-5">Seu plano</Button>
                  ) : p.checkout_url ? (
                    <a href={p.checkout_url} target="_blank" rel="noreferrer" className="mt-5">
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
