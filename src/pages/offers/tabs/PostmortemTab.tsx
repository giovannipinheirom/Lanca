import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { backend } from "../../../lib/backend";
import type { Offer, Pattern, Postmortem } from "../../../lib/types";
import { errorMessage } from "../../../lib/utils";
import { Badge, Button, Card, Field, Spinner, Switch, Textarea } from "../../../components/ui";
import { Section } from "./shared";

const lines = (s: string) => s.split("\n").map((l) => l.replace(/^[-•*\s]+/, "").trim()).filter((l) => l.length >= 3);

// Aba Pós-mortem (F6, G5): obrigatório ao encerrar. Cada linha de "o que funcionou" vira padrão de vitória e cada
// linha de "o que falhou" vira padrão de fracasso; os padrões voltam aos prompts das próximas ofertas.
export function PostmortemTab({ offer }: { offer: Offer }) {
  const [pm, setPm] = useState<Postmortem | null | undefined>(undefined);
  const [form, setForm] = useState({ resumo: "", funcionou: "", falhou: "", licoes: "" });
  const [patterns, setPatterns] = useState<Pattern[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    backend.getPostmortem(offer.id).then((p) => {
      setPm(p);
      if (p) setForm({ resumo: p.resumo, funcionou: p.funcionou, falhou: p.falhou, licoes: p.licoes });
    }).catch(() => setPm(null));
    backend.listPatterns().then((p) => setPatterns(p.filter((x) => x.offer_id === offer.id))).catch(() => {});
  }, [offer.id]);

  async function save() {
    setSaving(true);
    try {
      const saved = await backend.savePostmortem({ offer_id: offer.id, ...form });
      setPm(saved);
      // Padrões novos (não repete o que já virou padrão desta oferta)
      const known = new Set(patterns.map((p) => p.texto.toLowerCase()));
      const created: Pattern[] = [];
      for (const [tipo, list] of [["vitoria", lines(form.funcionou)], ["fracasso", lines(form.falhou)]] as const) {
        for (const texto of list) {
          if (known.has(texto.toLowerCase())) continue;
          created.push(await backend.createPattern({ tipo, texto, origem: offer.nome, offer_id: offer.id }));
          known.add(texto.toLowerCase());
        }
      }
      setPatterns((p) => [...created, ...p]);
      toast.success(created.length ? `Pós-mortem salvo. ${created.length} ${created.length === 1 ? "padrão novo" : "padrões novos"} nos aprendizados.` : "Pós-mortem salvo.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(p: Pattern) {
    setPatterns((x) => x.map((y) => (y.id === p.id ? { ...y, ativo: !p.ativo } : y)));
    try { await backend.updatePattern(p.id, { ativo: !p.ativo }); } catch (e) { toast.error(errorMessage(e)); }
  }

  if (pm === undefined) return <div className="flex min-h-40 items-center justify-center"><Spinner /></div>;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="space-y-5 p-5 md:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">Pós-mortem</h2>
          <Badge tone={pm ? "success" : offer.fase === "encerrada" ? "warning" : "neutral"}>
            G5 · {pm ? "registrado" : offer.fase === "encerrada" ? "pendente" : "ao encerrar"}
          </Badge>
        </div>
        <p className="text-sm text-muted">Obrigatório ao encerrar a oferta. Escreva uma ideia por linha em "funcionou" e "falhou": cada linha vira um padrão que entra nos prompts das próximas ofertas.</p>
        <Field label="Resumo"><Textarea value={form.resumo} maxLength={4000} onChange={(e) => setForm({ ...form, resumo: e.target.value })} className="min-h-20" placeholder="Ex.: morreu no CPA; o criativo de prova social segurou o CTR, mas o checkout converteu 18%." /></Field>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="O que funcionou (uma por linha)"><Textarea value={form.funcionou} maxLength={4000} onChange={(e) => setForm({ ...form, funcionou: e.target.value })} className="min-h-32" placeholder={"Gancho de culpa de mãe: CTR 2,1%\nBump de checklist a R$ 9,90"} /></Field>
          <Field label="O que falhou (uma por linha)"><Textarea value={form.falhou} maxLength={4000} onChange={(e) => setForm({ ...form, falhou: e.target.value })} className="min-h-32" placeholder={"Preço de R$ 27 travou o checkout\nVídeo longo no Reels"} /></Field>
        </div>
        <Field label="Lições"><Textarea value={form.licoes} maxLength={4000} onChange={(e) => setForm({ ...form, licoes: e.target.value })} className="min-h-20" /></Field>
        <div className="flex justify-end"><Button onClick={save} loading={saving} disabled={!form.resumo.trim() && !form.funcionou.trim() && !form.falhou.trim()}>Salvar pós-mortem</Button></div>
      </Card>

      <Section title="Padrões desta oferta" aside={<Link to="/aprendizados" className="text-sm text-primary-ink hover:underline">Todos os aprendizados</Link>}>
        {patterns.length === 0 ? (
          <p className="rounded-[var(--radius-panel)] border border-dashed border-line-strong p-5 text-sm text-muted">Os padrões aparecem aqui quando o pós-mortem é salvo.</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface">
            {patterns.map((p) => (
              <li key={p.id} className="flex items-start gap-3 p-3.5">
                <Badge tone={p.tipo === "vitoria" ? "success" : "danger"}>{p.tipo === "vitoria" ? "ganhou" : "perdeu"}</Badge>
                <p className={p.ativo ? "flex-1 text-sm" : "flex-1 text-sm text-muted line-through"}>{p.texto}</p>
                <Switch checked={p.ativo} onChange={() => toggle(p)} label={p.ativo ? "Desligar padrão" : "Ligar padrão"} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
