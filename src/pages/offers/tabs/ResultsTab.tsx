import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { FileUp } from "lucide-react";
import { backend } from "../../../lib/backend";
import { computeMetrics, metricsByAd } from "../../../lib/economics";
import { FIELD_LABEL, guessMapping, parseCsv, toMetricRows, type Mapping, type MetricField, type Source } from "../../../lib/metricsCsv";
import { isoDate } from "../../../lib/radar";
import type { Experiment, ExperimentMetric, Offer } from "../../../lib/types";
import { cn, errorMessage } from "../../../lib/utils";
import { Badge, Button, Card, Field, Input, Metric, Select, Spinner } from "../../../components/ui";
import { Section } from "./shared";
import { brl, pct } from "./method";
import { trackEvent } from "../../../lib/track";

const FIELDS = Object.keys(FIELD_LABEL) as MetricField[];

function Upload({ experiment, onDone }: { experiment: Experiment; onDone: () => void }) {
  const [fonte, setFonte] = useState<Source>("gerenciador");
  const [name, setName] = useState("");
  const [table, setTable] = useState<string[][] | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function pick(f?: File) {
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast.error("Arquivo maior que 5 MB."); return; }
    const t = parseCsv(await f.text());
    if (t.length < 2) { toast.error("O arquivo não tem linhas de dados."); return; }
    setName(f.name);
    setTable(t);
    setMapping(guessMapping(t[0]));
  }

  const parsed = useMemo(() => (table ? toMetricRows(table, mapping, fonte) : null), [table, mapping, fonte]);
  const reset = () => { setTable(null); setName(""); if (input.current) input.current.value = ""; };

  async function save() {
    if (!parsed?.rows.length) return;
    setSaving(true);
    try {
      const r = await backend.uploadExperimentMetrics(experiment.id, parsed.rows);
      trackEvent("csv_uploaded", { experiment_id: experiment.id, rows: parsed.rows.length });
      toast.success(`${r.inserted} ${r.inserted === 1 ? "linha nova" : "linhas novas"}${r.replaced ? `, ${r.replaced} substituídas` : ""}.`);
      reset();
      onDone();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-end gap-3 border-b border-line p-4">
        <Field label="Relatório">
          <Select value={fonte} onChange={(e) => setFonte(e.target.value as Source)} className="w-auto">
            <option value="gerenciador">Gerenciador de Anúncios (Meta)</option>
            <option value="utmify">Utmify</option>
          </Select>
        </Field>
        <Button variant="outline" onClick={() => input.current?.click()}><FileUp className="size-4" /> {name || "Escolher CSV"}</Button>
        {table && <Button variant="ghost" onClick={reset}>Limpar</Button>}
        <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <p className="w-full text-sm text-muted">
          Exporte por dia{fonte === "gerenciador" ? " e por anúncio (Divisão: Por tempo > Dia; nível Anúncio)" : ""}. Gasto, impressões e cliques valem do Gerenciador;
          vendas e receita valem da Utmify quando ela existir (o pixel subconta venda). Subir o mesmo relatório de novo substitui, não soma.
        </p>
      </div>

      {table && parsed && (
        <>
          <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
            {FIELDS.map((f) => (
              <Field key={f} label={FIELD_LABEL[f]}>
                <Select value={mapping[f] ?? ""} onChange={(e) => setMapping({ ...mapping, [f]: e.target.value === "" ? undefined : Number(e.target.value) })}>
                  <option value="">{f === "data" ? "Escolher (obrigatório)" : "Não tem"}</option>
                  {table[0].map((h, i) => <option key={i} value={i}>{h || `Coluna ${i + 1}`}</option>)}
                </Select>
              </Field>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 p-4">
            <Badge tone="success">{parsed.rows.length} linhas válidas</Badge>
            {parsed.errors.length > 0 && <Badge tone="danger">{parsed.errors.length} com erro</Badge>}
            {parsed.skipped > 0 && <span className="text-sm text-muted">{parsed.skipped} ignoradas (total ou vazias)</span>}
            <Button className="ml-auto" onClick={save} loading={saving} disabled={!parsed.rows.length}>Gravar no teste</Button>
          </div>
          {parsed.errors.length > 0 && (
            <ul className="max-h-40 space-y-1 overflow-y-auto border-t border-line bg-danger/5 p-4 text-sm scroll-thin">
              {parsed.errors.slice(0, 50).map((e) => <li key={e.line}><span className="font-mono text-xs text-muted">linha {e.line}</span> · {e.message}</li>)}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

// Aba Resultados (F5): os números de cada teste, calculados em código (seção 14.8). A IA não entra aqui.
export function ResultsTab({ offer }: { offer: Offer }) {
  const [exps, setExps] = useState<Experiment[] | null>(null);
  const [current, setCurrent] = useState<string>("");
  const [rows, setRows] = useState<ExperimentMetric[]>([]);
  const [draft, setDraft] = useState({ nome: "", inicio: isoDate(new Date()), orcamento: "" });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    backend.listExperiments(offer.id).then((e) => { setExps(e); setCurrent((c) => c || e[0]?.id || ""); }).catch(() => setExps([]));
  }, [offer.id]);
  const loadRows = () => { if (current) backend.listExperimentMetrics(current).then(setRows).catch(() => setRows([])); else setRows([]); };
  useEffect(loadRows, [current]);

  const exp = exps?.find((e) => e.id === current);
  const m = useMemo(() => computeMetrics(rows, offer.economics), [rows, offer.economics]);
  const ads = useMemo(() => metricsByAd(rows, offer.economics), [rows, offer.economics]);

  async function create() {
    setCreating(true);
    try {
      const orc = Number(draft.orcamento.replace(",", "."));
      const e = await backend.createExperiment({ offer_id: offer.id, nome: draft.nome, inicio: draft.inicio, orcamento: Number.isFinite(orc) && orc > 0 ? orc : null });
      setExps((x) => [e, ...(x ?? [])]);
      setCurrent(e.id);
      setDraft({ nome: "", inicio: isoDate(new Date()), orcamento: "" });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  async function toggleStatus() {
    if (!exp) return;
    const status = exp.status === "ativo" ? "encerrado" : "ativo";
    const fim = status === "encerrado" ? isoDate(new Date()) : null;
    try {
      await backend.updateExperiment(exp.id, { status, fim });
      setExps((x) => x!.map((e) => (e.id === exp.id ? { ...e, status, fim } : e)));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  if (exps === null) return <div className="flex min-h-40 items-center justify-center"><Spinner /></div>;

  const profitTone = m.lucro == null ? "" : m.lucro >= 0 ? "text-success" : "text-danger";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        {exps.length > 0 && (
          <Field label="Teste">
            <Select value={current} onChange={(e) => setCurrent(e.target.value)} className="w-auto min-w-56">
              {exps.map((e) => <option key={e.id} value={e.id}>{e.nome} · {e.status === "ativo" ? "ativo" : "encerrado"}</option>)}
            </Select>
          </Field>
        )}
        <div className="ml-auto flex flex-wrap items-end gap-2 rounded-[var(--radius-panel)] border border-line bg-surface p-3">
          <Field label="Novo teste"><Input value={draft.nome} maxLength={120} onChange={(e) => setDraft({ ...draft, nome: e.target.value })} placeholder="Ex.: Teste 1 · 3 criativos" /></Field>
          <Field label="Início"><Input type="date" value={draft.inicio} onChange={(e) => setDraft({ ...draft, inicio: e.target.value })} /></Field>
          <Field label="Orçamento (R$)"><Input inputMode="decimal" className="w-28 font-mono" value={draft.orcamento} onChange={(e) => setDraft({ ...draft, orcamento: e.target.value })} /></Field>
          <Button variant="outline" onClick={create} loading={creating} disabled={!draft.nome.trim()}>Criar</Button>
        </div>
      </div>

      {!exp ? (
        <Card className="p-6 text-sm text-muted">Crie um teste para subir os relatórios. Um teste é um período de anúncios com um orçamento: as decisões do consultor são por teste.</Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted">Desde {new Date(`${exp.inicio}T12:00:00`).toLocaleDateString("pt-BR")}{exp.fim ? ` até ${new Date(`${exp.fim}T12:00:00`).toLocaleDateString("pt-BR")}` : ""} · orçamento {brl(exp.orcamento)}</p>
            <Badge tone={m.dados_suficientes ? "success" : "warning"}>{m.dados_suficientes ? "dados suficientes para decidir" : "dados insuficientes"}</Badge>
            <Button variant="ghost" size="sm" className="ml-auto" onClick={toggleStatus}>{exp.status === "ativo" ? "Encerrar teste" : "Reabrir teste"}</Button>
          </div>

          <Upload experiment={exp} onDone={loadRows} />

          {rows.length > 0 && (
            <>
              <Card className="grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-4">
                {([
                  ["Gasto", brl(m.gasto), `${m.impressoes.toLocaleString("pt-BR")} impressões`],
                  ["Vendas", m.vendas.toLocaleString("pt-BR"), `receita ${brl(m.receita)} · pela ${m.fonte_vendas}`],
                  ["CPA", brl(m.cpa), `equilíbrio ${brl(m.cpa_equilibrio)} · alvo ${brl(m.cpa_alvo)}`],
                  ["ROAS", m.roas == null ? "—" : m.roas.toLocaleString("pt-BR"), `equilíbrio ${m.roas_equilibrio ?? "—"}`],
                  ["CTR", pct(m.ctr), `${m.cliques.toLocaleString("pt-BR")} cliques`],
                  ["CPC", brl(m.cpc), ""],
                  ["Conversão do checkout", pct(m.conv_checkout, 1), `${m.checkouts} checkouts iniciados`],
                  ["Ticket médio", brl(m.aov), `receita líquida por venda ${brl(m.receita_liquida_venda)}`],
                ] as const).map(([label, value, detail]) => (
                  <div key={label} className="bg-surface p-4"><Metric label={label} value={value} detail={detail || undefined} /></div>
                ))}
              </Card>
              <Card className="flex flex-wrap items-baseline gap-x-8 gap-y-2 p-4">
                <p className="text-sm text-muted">Lucro do teste</p>
                <p className={cn("font-mono text-2xl tabular", profitTone)}>{brl(m.lucro)}</p>
                <p className="text-sm text-muted">
                  Mínimo para decidir: {m.min_vendas} vendas ou {brl(m.min_gasto)} de gasto. Os parâmetros (taxa, imposto, margem, mínimos) ficam na aba DNA, em Economia.
                </p>
              </Card>

              <Section title="Por anúncio">
                <Card className="overflow-x-auto scroll-thin">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="border-b border-line text-left text-muted">
                      <tr>{["Anúncio", "Gasto", "CTR", "CPC", "Checkouts", "Vendas", "CPA", "ROAS"].map((h, i) => <th key={h} className={cn("px-3 py-2.5 font-normal", i > 0 && "text-right")}>{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {ads.map((a) => (
                        <tr key={a.anuncio}>
                          <td className="max-w-72 truncate px-3 py-2.5">{a.anuncio}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular">{brl(a.gasto)}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular">{pct(a.ctr)}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular">{brl(a.cpc)}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular">{a.checkouts}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular">{a.vendas}</td>
                          <td className={cn("px-3 py-2.5 text-right font-mono tabular", a.cpa != null && m.cpa_equilibrio != null && a.cpa > m.cpa_equilibrio && "text-danger")}>{brl(a.cpa)}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular">{a.roas ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              </Section>
            </>
          )}
        </>
      )}
    </div>
  );
}
