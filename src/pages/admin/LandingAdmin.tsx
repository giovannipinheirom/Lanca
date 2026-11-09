import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, RotateCcw } from "lucide-react";
import { backend } from "../../lib/backend";
import { LANDING_DEFAULTS, withDefaults, type LandingContent } from "../../lib/landing";
import { useApp } from "../../state/appContext";
import { formatMoney } from "../../lib/utils";
import { errorMessage } from "../../lib/utils";
import { Button, Card, Field, Input, Spinner, Switch, Textarea } from "../../components/ui";

// Edita a landing page de vendas (/oferta). Campo apagado volta ao texto padrão.
export default function LandingAdmin() {
  const [c, setC] = useState<LandingContent | null>(null);
  const [saving, setSaving] = useState(false);
  const { plans } = useApp();
  const set = <K extends keyof LandingContent>(k: K, v: LandingContent[K]) => setC((x) => (x ? { ...x, [k]: v } : x));

  useEffect(() => {
    backend.getLanding().then((s) => setC(withDefaults(s))).catch((e) => toast.error(errorMessage(e)));
  }, []);

  async function save() {
    if (!c) return;
    setSaving(true);
    try {
      await backend.adminSaveLanding({ ...c, pains: c.pains.map((p) => p.trim()).filter(Boolean), vsl: c.vsl.trim(), cta_url: c.cta_url.trim() });
      toast.success("Landing page salva");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  function resetTexts() {
    if (!c || !confirm("Voltar todos os textos ao padrão? A VSL e o link do botão continuam.")) return;
    setC({ ...LANDING_DEFAULTS, plan_ids: c.plan_ids, plan_labels: c.plan_labels, vsl: c.vsl, vsl_vertical: c.vsl_vertical, cta_delay_seconds: c.cta_delay_seconds, cta_url: c.cta_url });
  }

  if (!c) return <div className="flex justify-center p-10"><Spinner /></div>;
  const pageUrl = `${window.location.origin}/oferta`;

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="font-display font-semibold">Landing page de vendas</p>
          <p className="truncate text-sm text-muted">{pageUrl} · use este link nos anúncios (os parâmetros utm/src/sck seguem para o checkout)</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={resetTexts}><RotateCcw className="size-4" /> Textos padrão</Button>
          <a href="/oferta" target="_blank" rel="noreferrer"><Button variant="outline">Abrir página <ExternalLink className="size-4" /></Button></a>
          <Button onClick={save} loading={saving}>Salvar</Button>
        </div>
      </Card>

      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <p className="text-xs text-muted sm:col-span-2 font-mono">VSL e botão</p>
        <Field
          label="VSL"
          className="sm:col-span-2"
          hint="Link do YouTube, Vimeo ou Panda Video, ou o código de incorporação da VTurb. Se a VTurb oferecer a opção por iframe, prefira ela."
        >
          <Textarea className="min-h-20 font-mono text-xs" placeholder="https://www.youtube.com/watch?v=... ou <iframe ...>" value={c.vsl} onChange={(e) => set("vsl", e.target.value)} />
        </Field>
        <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2">
          <div>
            <p className="text-sm font-medium">Vídeo vertical (9:16)</p>
            <p className="text-xs text-muted">Desligado: horizontal (16:9).</p>
          </div>
          <Switch checked={c.vsl_vertical} onChange={(v) => set("vsl_vertical", v)} label="Vídeo vertical" />
        </div>
        <Field label="Mostrar o botão depois de (segundos)" hint="0 = sempre visível. Com tempo, o botão e o resto da página aparecem só depois (você, como admin, vê tudo).">
          <Input type="number" min={0} value={c.cta_delay_seconds} onChange={(e) => set("cta_delay_seconds", Math.max(0, Number(e.target.value)))} />
        </Field>
        <Field label="Texto do botão"><Input value={c.cta_label} onChange={(e) => set("cta_label", e.target.value)} /></Field>
        <Field label="Link do botão (checkout)" hint="Vazio: leva para a tela de cadastro/login.">
          <Input placeholder="https://pay.hotmart.com/..." value={c.cta_url} onChange={(e) => set("cta_url", e.target.value)} />
        </Field>
      </Card>

      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <p className="text-xs text-muted sm:col-span-2 font-mono">Topo</p>
        <Field label="Chamada acima do título" className="sm:col-span-2"><Input value={c.eyebrow} onChange={(e) => set("eyebrow", e.target.value)} /></Field>
        <Field label="Título (headline)" className="sm:col-span-2"><Textarea className="min-h-16" value={c.headline} onChange={(e) => set("headline", e.target.value)} /></Field>
        <Field label="Subtítulo" className="sm:col-span-2"><Textarea className="min-h-16" value={c.subheadline} onChange={(e) => set("subheadline", e.target.value)} /></Field>
      </Card>

      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <p className="text-xs text-muted sm:col-span-2 font-mono">Dor</p>
        <Field label="Título da seção" className="sm:col-span-2"><Input value={c.pain_title} onChange={(e) => set("pain_title", e.target.value)} /></Field>
        <Field label="Dores (uma por linha)" className="sm:col-span-2">
          <Textarea className="min-h-36" value={c.pains.join("\n")} onChange={(e) => set("pains", e.target.value.split("\n"))} />
        </Field>
      </Card>

      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <p className="text-xs text-muted sm:col-span-2 font-mono">Mecanismo único</p>
        <Field label="Nome do mecanismo"><Input value={c.mechanism_name} onChange={(e) => set("mechanism_name", e.target.value)} /></Field>
        <Field label="Título da seção"><Input value={c.mechanism_title} onChange={(e) => set("mechanism_title", e.target.value)} /></Field>
        <Field label="Explicação" className="sm:col-span-2" hint="{mecanismo} vira o nome do mecanismo e {app} o nome da plataforma.">
          <Textarea className="min-h-28" value={c.mechanism_text} onChange={(e) => set("mechanism_text", e.target.value)} />
        </Field>
        {c.steps.map((s, i) => (
          <div key={i} className="grid gap-2 rounded-xl border border-line p-3 sm:col-span-2 sm:grid-cols-[200px_1fr]">
            <Input aria-label={`Passo ${i + 1}: título`} placeholder={`Passo ${i + 1}`} value={s.title} onChange={(e) => set("steps", c.steps.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <Input aria-label={`Passo ${i + 1}: texto`} value={s.text} onChange={(e) => set("steps", c.steps.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
          </div>
        ))}
      </Card>

      <Card className="grid gap-4 p-6">
        <div>
          <p className="text-xs text-muted font-mono">Planos na landing</p>
          <p className="mt-1 text-sm text-muted">Marque os planos que aparecem, na ordem em que você marcar. O nome aqui vale só na landing; vazio usa o nome do plano. Nenhum marcado mostra todos os pagos.</p>
        </div>
        {plans.filter((p) => p.active && p.id !== "free" && p.price_cents > 0).sort((a, b) => a.price_cents - b.price_cents).map((p) => {
          const on = c.plan_ids.includes(p.id);
          return (
            <div key={p.id} className="grid items-center gap-2 rounded-xl border border-line p-3 sm:grid-cols-[auto_1fr_220px]">
              <label className="flex items-center gap-2.5 text-sm">
                <input type="checkbox" checked={on} onChange={(e) => set("plan_ids", e.target.checked ? [...c.plan_ids, p.id] : c.plan_ids.filter((id) => id !== p.id))} className="size-4 accent-[var(--primary)]" />
                <span className="font-medium">{p.name}</span>
                <span className="font-mono text-xs text-muted tabular">{formatMoney(p.price_cents)}/mês</span>
                {on && <span className="font-mono text-xs text-muted">#{c.plan_ids.indexOf(p.id) + 1}</span>}
              </label>
              <span />
              <Input aria-label={`Nome do ${p.name} na landing`} placeholder={p.name} value={c.plan_labels[p.id] ?? ""} onChange={(e) => set("plan_labels", { ...c.plan_labels, [p.id]: e.target.value })} />
            </div>
          );
        })}
      </Card>

      <Card className="grid gap-4 p-6 sm:grid-cols-2">
        <p className="text-xs text-muted sm:col-span-2 font-mono">Final</p>
        <div className="flex items-center justify-between rounded-xl border border-line px-3 py-2 sm:col-span-2">
          <div>
            <p className="text-sm font-medium">Mostrar as ferramentas</p>
            <p className="text-xs text-muted">Grade com as ferramentas ativas (nome e descrição da aba Ferramentas).</p>
          </div>
          <Switch checked={c.show_tools} onChange={(v) => set("show_tools", v)} label="Mostrar as ferramentas" />
        </div>
        <Field label="Título do fechamento" className="sm:col-span-2"><Input value={c.final_title} onChange={(e) => set("final_title", e.target.value)} /></Field>
        <Field label="Garantia" className="sm:col-span-2"><Textarea className="min-h-16" value={c.guarantee} onChange={(e) => set("guarantee", e.target.value)} /></Field>
      </Card>

      <div className="flex justify-end"><Button onClick={save} loading={saving}>Salvar</Button></div>
    </div>
  );
}
