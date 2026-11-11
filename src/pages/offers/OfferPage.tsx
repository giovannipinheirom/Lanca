import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Archive, ArchiveRestore, ArrowLeft, ArrowUpRight, Check, Download, X } from "lucide-react";
import { backend } from "../../lib/backend";
import { useApp } from "../../state/appContext";
import {
  AWARENESS, DNA_FIELDS, dnaCompleteness, gateFor, nextPhase, phaseLabel, PHASES, TONES,
  type OfferDna, type OfferEconomics,
} from "../../lib/offerMethod";
import type { Offer, OfferEvent } from "../../lib/types";
import { fmtDay } from "../../lib/radar";
import { offerVt } from "../../lib/viewTransition";
import { cn, errorMessage } from "../../lib/utils";
import { Badge, Button, Card, EmptyState, Field, Input, Select, Spinner, Tabs, Textarea } from "../../components/ui";
import { PhaseRail } from "../../components/offers/PhaseRail";
import { PhaseModal } from "../../components/offers/PhaseModal";
import { AnalysisTab } from "./tabs/AnalysisTab";
import { ModelingPanel } from "./tabs/ModelingPanel";
import { CreationTab } from "./tabs/CreationTab";
import { PrelaunchTab } from "./tabs/PrelaunchTab";
import { ResultsTab } from "./tabs/ResultsTab";
import { DecisionsTab } from "./tabs/DecisionsTab";
import { PostmortemTab } from "./tabs/PostmortemTab";
import { useTabTitle } from "../../state/tabsContext";
import { downloadZip, generationFiles, offerMarkdown } from "../../lib/exportKit";

// Página da oferta (seção 5): abas DNA · Análise · Criação · Pré-lançamento · Resultados · Decisões · Pós-mortem,
// mais o histórico das fases. Ao abrir, vai direto para a aba da fase em que a oferta está.

type Tab = "dna" | "analise" | "criacao" | "pre_lancamento" | "resultados" | "decisoes" | "pos_mortem" | "historico";
const TABS: { value: Tab; label: string }[] = [
  { value: "dna", label: "DNA" },
  { value: "analise", label: "Análise" },
  { value: "criacao", label: "Criação" },
  { value: "pre_lancamento", label: "Pré-lançamento" },
  { value: "resultados", label: "Resultados" },
  { value: "decisoes", label: "Decisões" },
  { value: "pos_mortem", label: "Pós-mortem" },
  { value: "historico", label: "Histórico" },
];
const TAB_FOR_PHASE: Record<Offer["fase"], Tab> = {
  analise: "analise", modelagem: "dna", criacao: "criacao", pre_lancamento: "pre_lancamento",
  em_teste: "resultados", decisao: "decisoes", encerrada: "pos_mortem",
};

type Unit = "brl" | "pct" | "int";
const ECON_FIELDS: { key: keyof OfferEconomics; label: string; hint: string; unit: Unit; advanced?: boolean }[] = [
  { key: "preco", label: "Preço (R$)", hint: "Preço do produto principal", unit: "brl" },
  { key: "bump", label: "Order bump (R$)", hint: "Vazio se não tiver", unit: "brl" },
  { key: "upsell", label: "Upsell (R$)", hint: "Vazio se não tiver", unit: "brl" },
  { key: "cpa_maximo", label: "CPA máximo (R$)", hint: "Quanto pode custar uma venda", unit: "brl" },
  { key: "orcamento_teste", label: "Orçamento do teste (R$)", hint: "Verba até a primeira decisão", unit: "brl" },
  { key: "taxa_pct", label: "Taxa da plataforma (%)", hint: "Vazio = 9,9% (Hotmart)", unit: "pct", advanced: true },
  { key: "taxa_fixa", label: "Taxa fixa por venda (R$)", hint: "Vazio = R$ 1,00", unit: "brl", advanced: true },
  { key: "imposto_pct", label: "Imposto (%)", hint: "Vazio = 0%", unit: "pct", advanced: true },
  { key: "margem_desejada", label: "Margem desejada (%)", hint: "Define o CPA alvo. Vazio = 30%", unit: "pct", advanced: true },
  { key: "min_vendas", label: "Mínimo de vendas para decidir", hint: "Vazio = 5", unit: "int", advanced: true },
  { key: "min_gasto", label: "Mínimo de gasto para decidir (R$)", hint: "Vazio = 2 × CPA de equilíbrio", unit: "brl", advanced: true },
];

// Percentuais ficam em fração no banco (0,099) e em % na tela (9,9)
const toField = (v: number | null | undefined, unit: Unit) =>
  v == null ? "" : String(unit === "pct" ? Math.round(v * 10000) / 100 : v).replace(".", ",");
const fromField = (s: string, unit: Unit): number | null => {
  const n = Number(s.replace(/\./g, "").replace(",", ".").trim());
  if (s.trim() === "" || !Number.isFinite(n) || n < 0) return null;
  if (unit === "int") return Math.round(n);
  if (unit === "pct") return Math.min(1, Math.round(n * 100) / 10000);
  return Math.round(n * 100) / 100;
};

function DnaTab({ offer, onSaved }: { offer: Offer; onSaved: (o: Offer) => void }) {
  const [dna, setDna] = useState<OfferDna>(offer.dna);
  const [econ, setEcon] = useState<Record<string, string>>(() =>
    Object.fromEntries(ECON_FIELDS.map((f) => [f.key, toField(offer.economics[f.key], f.unit)])));
  const [advanced, setAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);

  const economics = useMemo(() => Object.fromEntries(ECON_FIELDS.map((f) => [f.key, fromField(econ[f.key] ?? "", f.unit)])) as OfferEconomics, [econ]);
  const dirty = JSON.stringify(dna) !== JSON.stringify(offer.dna)
    || ECON_FIELDS.some((f) => (economics[f.key] ?? null) !== (offer.economics[f.key] ?? null));
  const pct = Math.round(dnaCompleteness(dna) * 100);

  async function save() {
    setSaving(true);
    try {
      const clean = Object.fromEntries(Object.entries(dna).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]).filter(([, v]) => v !== "")) as OfferDna;
      onSaved(await backend.updateOffer(offer.id, { dna: clean, economics }));
      setDna(clean);
      toast.success("Ficha salva.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const set = (k: keyof OfferDna, v: string) => setDna((d) => ({ ...d, [k]: v }));

  // Proposta da Modelagem com IA: entra no formulário para o cliente revisar e salvar
  function applyModeling(d: Partial<OfferDna>, e: Partial<OfferEconomics>) {
    setDna((x) => ({ ...x, ...d }));
    setEcon((x) => ({ ...x, ...Object.fromEntries(Object.entries(e).map(([k, v]) => [k, toField(v as number, "brl")])) }));
  }

  return (
    <>
    <ModelingPanel offer={offer} onApply={applyModeling} />
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card className="p-5 md:p-6">
        <div className="mb-5 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-2xl font-bold">DNA da oferta</h2>
          <span className="font-mono text-xs text-muted">{pct}% preenchido</span>
        </div>
        <p className="mb-6 max-w-2xl text-sm text-muted">
          É o que as ferramentas vão receber quando forem abertas de dentro desta oferta. Escreva só o que é verdade:
          prova que ainda não existe fica como [INSERIR ...].
        </p>
        <div className="grid gap-5 md:grid-cols-2">
          {DNA_FIELDS.map((f) => (
            <Field key={f.key} label={f.label} hint={f.hint} className={f.long ? "md:col-span-2" : undefined}>
              {f.long ? (
                <Textarea value={(dna[f.key] as string) ?? ""} maxLength={f.key === "voz" ? 4000 : 2000} onChange={(e) => set(f.key, e.target.value)} className={f.key === "voz" ? "min-h-32" : "min-h-20"} />
              ) : (
                <Input value={(dna[f.key] as string) ?? ""} maxLength={200} onChange={(e) => set(f.key, e.target.value)} />
              )}
            </Field>
          ))}
          <Field label="Nível de consciência" hint={AWARENESS.find((a) => a.id === dna.consciencia)?.hint ?? "Escala de Schwartz"}>
            <Select value={dna.consciencia ?? ""} onChange={(e) => set("consciencia", e.target.value)}>
              <option value="">Escolher</option>
              {AWARENESS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
            </Select>
          </Field>
          <Field label="Tom" hint="Como a oferta fala">
            <Select value={dna.tom ?? ""} onChange={(e) => set("tom", e.target.value)}>
              <option value="">Escolher</option>
              {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
        </div>
      </Card>

      <div className="space-y-4">
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">Economia</h2>
          <p className="mt-1 text-sm text-muted">Base do CPA de equilíbrio, do CPA alvo e do consultor (seção 14.8).</p>
          <div className="mt-4 space-y-4">
            {ECON_FIELDS.filter((f) => advanced || !f.advanced).map((f) => (
              <Field key={f.key} label={f.label} hint={f.hint}>
                <Input inputMode="decimal" className="font-mono tabular" value={econ[f.key] ?? ""} onChange={(e) => setEcon((x) => ({ ...x, [f.key]: e.target.value }))} placeholder={f.unit === "brl" ? "0,00" : "—"} />
              </Field>
            ))}
            <button type="button" onClick={() => setAdvanced((a) => !a)} className="text-sm text-primary-ink underline-offset-4 hover:underline">
              {advanced ? "Esconder taxas e mínimos" : "Taxas, margem e mínimo de dados"}
            </button>
          </div>
        </Card>
        <div className="sticky bottom-4 flex items-center justify-end gap-3 rounded-[var(--radius-panel)] border border-line bg-surface p-3 shadow-[var(--shadow-float)]">
          <span className="text-sm text-muted">{dirty ? "Alterações não salvas" : "Tudo salvo"}</span>
          <Button onClick={save} loading={saving} disabled={!dirty}>Salvar ficha</Button>
        </div>
      </div>
    </div>
    </>
  );
}

function HistoryTab({ offer }: { offer: Offer }) {
  const [events, setEvents] = useState<OfferEvent[] | null>(null);
  useEffect(() => { backend.listOfferEvents(offer.id).then(setEvents).catch(() => setEvents([])); }, [offer.id, offer.fase]);
  if (events === null) return <div className="flex min-h-40 items-center justify-center"><Spinner /></div>;
  return (
    <Card className="overflow-hidden">
      <ol className="divide-y divide-line">
        {events.map((e) => {
          const ok = e.checklist.filter((c) => c.ok).length;
          return (
            <li key={e.id} className="p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm">
                  <span className="text-muted">{phaseLabel(e.de)}</span> → <span className="font-medium">{phaseLabel(e.para)}</span>
                  {e.portao && <Badge className="ml-2" tone={ok === e.checklist.length ? "success" : "warning"}>{e.portao} · {ok}/{e.checklist.length}</Badge>}
                </p>
                <span className="font-mono text-xs text-muted">{new Date(e.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
              </div>
              {e.checklist.length > 0 && (
                <ul className="mt-3 grid gap-1 text-sm md:grid-cols-2">
                  {e.checklist.map((c) => (
                    <li key={c.id} className={cn("flex items-start gap-2", !c.ok && "text-muted")}>
                      {c.ok ? <Check className="mt-0.5 size-3.5 shrink-0 text-success" /> : <X className="mt-0.5 size-3.5 shrink-0 text-warning" />}
                      {c.label}
                    </li>
                  ))}
                </ul>
              )}
              {e.nota && <p className="mt-3 border-l-2 border-line-strong pl-3 text-sm">{e.nota}</p>}
            </li>
          );
        })}
        <li className="p-5 text-sm text-muted">
          Oferta criada {offer.origem === "radar" ? "a partir do radar" : "do zero"} em {new Date(offer.created_at).toLocaleDateString("pt-BR")}.
        </li>
      </ol>
    </Card>
  );
}

export default function OfferPage() {
  const { id = "" } = useParams();
  const { branding } = useApp();
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined);
  const [params, setParams] = useSearchParams();
  const tabParam = params.get("aba") as Tab | null;
  const [moveOpen, setMoveOpen] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [moveTo, setMoveTo] = useState<Offer["fase"] | undefined>();

  useEffect(() => { backend.getOffer(id).then(setOffer).catch(() => setOffer(null)); }, [id]);
  useTabTitle(offer?.nome);
  // Título da aba com o estado (seção 13.3); volta ao nome da marca ao sair
  useEffect(() => {
    if (!offer) return;
    document.title = `${offer.nome} · ${phaseLabel(offer.fase)} — ${branding.app_name}`;
    return () => { document.title = branding.app_name; };
  }, [offer, branding.app_name]);

  async function downloadKit() {
    if (!offer) return;
    setZipping(true);
    try {
      const gens = await backend.listMyGenerations({ offerId: offer.id, limit: 500 });
      const r = await downloadZip(`kit-${offer.nome}`, [{ name: "ficha-da-oferta.md", text: offerMarkdown(offer) }, ...generationFiles(gens, "pecas/")]);
      toast.success(r.failed ? `Kit baixado; ${r.failed} ${r.failed === 1 ? "arquivo ficou" : "arquivos ficaram"} de fora (links no LEIA-ME).` : "Kit da oferta baixado.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setZipping(false);
    }
  }

  if (offer === undefined) return <div className="flex min-h-60 items-center justify-center"><Spinner /></div>;
  if (offer === null) {
    return <EmptyState icon={<ArrowLeft className="size-5" />} title="Oferta não encontrada" text="Ela pode ter sido criada em outra conta." action={<Link to="/ofertas" className="text-sm text-primary-ink underline">Voltar às ofertas</Link>} />;
  }

  const tab: Tab = tabParam && TABS.some((t) => t.value === tabParam) ? tabParam : TAB_FOR_PHASE[offer.fase];
  const setTab = (t: Tab) => setParams({ aba: t }, { replace: true });
  const next = nextPhase(offer.fase);
  const nextGate = next ? gateFor(offer.fase, next) : null;
  const phase = PHASES.find((p) => p.id === offer.fase)!;

  async function toggleArchive() {
    try {
      setOffer(await backend.updateOffer(offer!.id, { archived_at: offer!.archived_at ? null : new Date().toISOString() }));
      toast.success(offer!.archived_at ? "Oferta desarquivada." : "Oferta arquivada. Ela continua no histórico.");
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const openMove = (to?: Offer["fase"]) => { setMoveTo(to); setMoveOpen(true); };

  return (
    <div>
      <Link to="/ofertas" viewTransition className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Minhas ofertas
      </Link>

      <header className="mb-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="mb-2 font-mono text-xs text-muted">Oferta · {offer.origem === "radar" ? "a partir do radar" : "do zero"}</p>
            <h1 className="font-display text-3xl font-bold md:text-4xl" style={offerVt(offer.id)}>{offer.nome}</h1>
            {offer.archived_at && <Badge className="mt-2">arquivada</Badge>}
          </div>
          <div className="flex flex-wrap gap-2">
            {!offer.archived_at && next && (
              <Button onClick={() => openMove(next)}>
                {nextGate ? `${nextGate.id} · ` : ""}Passar para {phaseLabel(next)}
              </Button>
            )}
            {!offer.archived_at && <Button variant="outline" onClick={() => openMove()}>Mudar de fase</Button>}
            {/* Exportar sem prender: a ficha (DNA e economia) e todas as peças da oferta num .zip */}
            <Button variant="ghost" onClick={downloadKit} loading={zipping} title="Baixar a ficha e as peças desta oferta">
              <Download className="size-4" /> <span className="hidden sm:inline">Baixar kit</span>
            </Button>
            <Button variant="ghost" onClick={toggleArchive} title={offer.archived_at ? "Desarquivar" : "Arquivar"}>
              {offer.archived_at ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
              <span className="hidden sm:inline">{offer.archived_at ? "Desarquivar" : "Arquivar"}</span>
            </Button>
          </div>
        </div>

        <Card className="mt-6 p-5">
          <PhaseRail fase={offer.fase} className="pt-4" />
          <p className="mt-5 border-t border-line pt-4 text-sm">
            <span className="font-medium">{phase.label}.</span> <span className="text-muted">{phase.what}</span>
          </p>
        </Card>
      </header>

      {offer.radar_ref && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="min-w-0">
            <p className="text-sm text-muted">Oferta de referência (radar, {fmtDay(offer.radar_ref.ultima_data, { day: "2-digit", month: "short" })})</p>
            <p className="truncate font-medium">{offer.radar_ref.oferta} <span className="font-normal text-muted">· {offer.radar_ref.anunciante}</span></p>
          </div>
          <div className="flex items-center gap-5">
            <p className="text-right font-mono text-sm tabular">
              {offer.radar_ref.anuncios_ativos} <span className="text-muted">ativos</span>
              {offer.radar_ref.variacao != null && <span className={cn("ml-2", offer.radar_ref.variacao > 0 && "text-primary-ink")}>{offer.radar_ref.variacao > 0 ? "+" : ""}{offer.radar_ref.variacao}</span>}
            </p>
            <a href={offer.radar_ref.link_ad_library} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-sm text-primary-ink hover:underline">
              Biblioteca <ArrowUpRight className="size-3.5" />
            </a>
          </div>
        </Card>
      )}

      <div className="scroll-thin -mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Tabs<Tab> value={tab} onChange={setTab} items={TABS} className="min-w-max flex-nowrap" />
      </div>
      {tab === "dna" && <DnaTab key={offer.id} offer={offer} onSaved={setOffer} />}
      {tab === "analise" && <AnalysisTab offer={offer} onOffer={setOffer} />}
      {tab === "criacao" && <CreationTab offer={offer} />}
      {tab === "pre_lancamento" && <PrelaunchTab key={offer.id} offer={offer} onOffer={setOffer} onAdvance={() => openMove("em_teste")} />}
      {tab === "resultados" && <ResultsTab offer={offer} />}
      {tab === "decisoes" && <DecisionsTab offer={offer} onMoveDecision={() => openMove("decisao")} />}
      {tab === "pos_mortem" && <PostmortemTab offer={offer} />}
      {tab === "historico" && <HistoryTab offer={offer} />}

      <PhaseModal offer={offer} open={moveOpen} onClose={() => setMoveOpen(false)} onMoved={setOffer} initialTo={moveTo} />
    </div>
  );
}
