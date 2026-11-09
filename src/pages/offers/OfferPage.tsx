import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { Archive, ArchiveRestore, ArrowLeft, ArrowUpRight, Check, X } from "lucide-react";
import { backend } from "../../lib/backend";
import { useApp } from "../../state/app";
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

// Página da oferta (seção 5). Nesta fase: DNA, economia, origem e histórico. As abas Análise, Criação,
// Pré-lançamento, Resultados, Decisões e Pós-mortem entram nas fases F3 a F6.

type Tab = "dna" | "historico";

const ECON_FIELDS: { key: keyof OfferEconomics; label: string; hint: string }[] = [
  { key: "preco", label: "Preço (R$)", hint: "Preço do produto principal" },
  { key: "bump", label: "Order bump (R$)", hint: "Vazio se não tiver" },
  { key: "upsell", label: "Upsell (R$)", hint: "Vazio se não tiver" },
  { key: "cpa_maximo", label: "CPA máximo (R$)", hint: "Quanto pode custar uma venda" },
  { key: "orcamento_teste", label: "Orçamento do teste (R$)", hint: "Verba até a primeira decisão" },
];

const toMoney = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
const fromMoney = (s: string): number | null => {
  const n = Number(s.replace(/\./g, "").replace(",", ".").trim());
  return s.trim() === "" || !Number.isFinite(n) || n < 0 ? null : Math.round(n * 100) / 100;
};

function DnaTab({ offer, onSaved }: { offer: Offer; onSaved: (o: Offer) => void }) {
  const [dna, setDna] = useState<OfferDna>(offer.dna);
  const [econ, setEcon] = useState<Record<string, string>>(() =>
    Object.fromEntries(ECON_FIELDS.map((f) => [f.key, toMoney(offer.economics[f.key])])));
  const [saving, setSaving] = useState(false);

  const economics = useMemo(() => Object.fromEntries(ECON_FIELDS.map((f) => [f.key, fromMoney(econ[f.key] ?? "")])) as OfferEconomics, [econ]);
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

  return (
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
                <Textarea value={(dna[f.key] as string) ?? ""} maxLength={2000} onChange={(e) => set(f.key, e.target.value)} className="min-h-20" />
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
          <p className="mt-1 text-sm text-muted">Base para o CPA de equilíbrio e o consultor (F5). Valores em reais.</p>
          <div className="mt-4 space-y-4">
            {ECON_FIELDS.map((f) => (
              <Field key={f.key} label={f.label} hint={f.hint}>
                <Input inputMode="decimal" className="font-mono tabular" value={econ[f.key] ?? ""} onChange={(e) => setEcon((x) => ({ ...x, [f.key]: e.target.value }))} placeholder="0,00" />
              </Field>
            ))}
          </div>
        </Card>
        <div className="sticky bottom-4 flex items-center justify-end gap-3 rounded-[var(--radius-panel)] border border-line bg-surface p-3 shadow-[var(--shadow-float)]">
          <span className="text-sm text-muted">{dirty ? "Alterações não salvas" : "Tudo salvo"}</span>
          <Button onClick={save} loading={saving} disabled={!dirty}>Salvar ficha</Button>
        </div>
      </div>
    </div>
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
  const [tab, setTab] = useState<Tab>("dna");
  const [moveOpen, setMoveOpen] = useState(false);
  const [moveTo, setMoveTo] = useState<Offer["fase"] | undefined>();

  useEffect(() => { backend.getOffer(id).then(setOffer).catch(() => setOffer(null)); }, [id]);
  // Título da aba com o estado (seção 13.3); volta ao nome da marca ao sair
  useEffect(() => {
    if (!offer) return;
    document.title = `${offer.nome} · ${phaseLabel(offer.fase)} — ${branding.app_name}`;
    return () => { document.title = branding.app_name; };
  }, [offer, branding.app_name]);

  if (offer === undefined) return <div className="flex min-h-60 items-center justify-center"><Spinner /></div>;
  if (offer === null) {
    return <EmptyState icon={<ArrowLeft className="size-5" />} title="Oferta não encontrada" text="Ela pode ter sido criada em outra conta." action={<Link to="/ofertas" className="text-sm text-primary-ink underline">Voltar às ofertas</Link>} />;
  }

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
            <p className="mb-2 font-mono text-xs text-muted uppercase">Oferta · {offer.origem === "radar" ? "a partir do radar" : "do zero"}</p>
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

      <Tabs<Tab> value={tab} onChange={setTab} items={[{ value: "dna", label: "DNA" }, { value: "historico", label: "Histórico" }]} className="mb-6" />
      {tab === "dna" ? <DnaTab key={offer.id} offer={offer} onSaved={setOffer} /> : <HistoryTab offer={offer} />}

      <PhaseModal offer={offer} open={moveOpen} onClose={() => setMoveOpen(false)} onMoved={setOffer} initialTo={moveTo} />
    </div>
  );
}
