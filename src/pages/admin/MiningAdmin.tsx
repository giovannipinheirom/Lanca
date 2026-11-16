import { useEffect, useRef, useState, type DragEvent } from "react";
import { toast } from "sonner";
import { FileUp } from "lucide-react";
import { backend } from "../../lib/backend";
import { parseRadarCsv, RADAR_HEADER, RADAR_HEADER_EXTRA, type CsvError, type MiningRun, type RadarRow } from "../../lib/radar";
import { errorMessage } from "../../lib/utils";
import { Badge, Button, Card, Field, Input } from "../../components/ui";

// Admin > Mineração (seção 6): o CSV gerado pela rotina de mineração (fora do app) entra por aqui.
// Mostra a prévia com as linhas válidas e os erros por linha; só grava depois da confirmação.
const MAX_BYTES = 5 * 1024 * 1024;
const fmtDate = (d: string | null) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "—");

export default function MiningAdmin() {
  const [file, setFile] = useState<File | null>(null);
  const [parsed, setParsed] = useState<{ rows: RadarRow[]; errors: CsvError[] } | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState(false);
  const [runs, setRuns] = useState<MiningRun[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadRuns = () => backend.adminListMiningRuns().then(setRuns).catch(() => setRuns([]));
  useEffect(() => { loadRuns(); }, []);

  async function pick(f: File | undefined) {
    if (!f) return;
    if (f.size > MAX_BYTES) { toast.error("Arquivo maior que 5 MB. Divida a mineração em mais de um CSV."); return; }
    if (!/\.csv$/i.test(f.name)) { toast.error("Envie um arquivo .csv"); return; }
    setFile(f);
    setParsed(parseRadarCsv(await f.text()));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    pick(e.dataTransfer.files[0]);
  }

  function reset() {
    setFile(null);
    setParsed(null);
    setNotes("");
    if (inputRef.current) inputRef.current.value = "";
  }

  async function confirm() {
    if (!file || !parsed?.rows.length) return;
    setSaving(true);
    try {
      const r = await backend.adminUploadMining({ name: file.name, notes }, parsed.rows);
      toast.success(`${r.inserted} ${r.inserted === 1 ? "linha nova" : "linhas novas"}${r.replaced ? ` e ${r.replaced} ${r.replaced === 1 ? "substituída" : "substituídas"}` : ""}. Radar atualizado.`);
      reset();
      loadRuns();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const dates = parsed ? [...new Set(parsed.rows.map((r) => r.data))].sort() : [];

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-4">
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold">Subir mineração</h2>
          <p className="mt-1 text-sm text-muted">
            CSV com vírgula, UTF-8 e ponto decimal. Subir de novo a mesma data e oferta substitui a linha, sem duplicar.
          </p>
          <div
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className={`mt-4 flex flex-col items-start gap-3 rounded-[var(--radius-control)] border border-dashed p-5 ${drag ? "border-primary bg-primary/5" : "border-line-strong"}`}
          >
            <div className="flex items-center gap-3">
              <FileUp className="size-5 text-muted" />
              <p className="text-sm">{file ? <span className="font-medium">{file.name}</span> : "Arraste o snapshots.csv aqui ou escolha o arquivo."}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>Escolher arquivo</Button>
              {file && <Button variant="ghost" size="sm" onClick={reset}>Limpar</Button>}
            </div>
            <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </div>
          <p className="mt-3 font-mono text-xs break-all text-muted">{RADAR_HEADER.join(",")}<span className="text-primary-ink">,{RADAR_HEADER_EXTRA.join(",")}</span></p>
          <p className="mt-1 text-xs text-muted">As duas últimas são opcionais: o link de um anúncio da oferta na Biblioteca e o site para onde ele leva. Sem elas, o CSV antigo continua valendo.</p>
        </Card>

        {parsed && (
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
              <p className="font-display text-lg font-bold">Prévia</p>
              <Badge tone="success">{parsed.rows.length} válidas</Badge>
              {parsed.errors.length > 0 && <Badge tone="danger">{parsed.errors.length} com erro</Badge>}
              {dates.length > 0 && <span className="font-mono text-xs text-muted">{dates.length === 1 ? fmtDate(dates[0]) : `${fmtDate(dates[0])} a ${fmtDate(dates[dates.length - 1])}`}</span>}
            </div>

            {parsed.errors.length > 0 && (
              <div className="max-h-56 overflow-y-auto border-b border-line bg-danger/5 p-4 scroll-thin">
                <p className="mb-2 text-sm font-medium text-danger">Estas linhas não vão ser gravadas:</p>
                <ul className="space-y-1 text-sm">
                  {parsed.errors.slice(0, 100).map((e) => (
                    <li key={e.line}><span className="font-mono text-xs text-muted">linha {e.line}</span> · {e.message}</li>
                  ))}
                  {parsed.errors.length > 100 && <li className="text-muted">e mais {parsed.errors.length - 100}.</li>}
                </ul>
              </div>
            )}

            {parsed.rows.length > 0 && (
              <div className="overflow-x-auto scroll-thin">
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-left text-muted">
                    <tr>
                      {["Data", "Oferta", "Anunciante", "Nicho", "Ativos", "Famílias", "Preço"].map((h) => <th key={h} className="px-4 py-2 font-normal whitespace-nowrap">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {parsed.rows.slice(0, 15).map((r) => (
                      <tr key={`${r.data}${r.page_id}${r.oferta}`}>
                        <td className="px-4 py-2 font-mono text-xs whitespace-nowrap">{r.data}</td>
                        <td className="max-w-56 truncate px-4 py-2">{r.oferta}</td>
                        <td className="max-w-44 truncate px-4 py-2 text-muted">{r.anunciante}</td>
                        <td className="px-4 py-2 text-muted">{r.nicho || "—"}</td>
                        <td className="px-4 py-2 text-right font-mono tabular">{r.anuncios_ativos}</td>
                        <td className="px-4 py-2 text-right font-mono tabular">{r.familias_vivas ?? "—"}</td>
                        <td className="px-4 py-2 text-right font-mono tabular">{r.preco == null ? "—" : r.preco.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsed.rows.length > 15 && <p className="border-t border-line px-4 py-2 text-sm text-muted">e mais {parsed.rows.length - 15} linhas.</p>}
              </div>
            )}

            <div className="flex flex-wrap items-end gap-3 border-t border-line p-4">
              <Field label="Observação (opcional)" className="min-w-60 flex-1">
                <Input value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: mineração de segunda, nichos de saúde" />
              </Field>
              <Button onClick={confirm} loading={saving} disabled={!parsed.rows.length}>
                Gravar {parsed.rows.length} {parsed.rows.length === 1 ? "linha" : "linhas"}
              </Button>
            </div>
          </Card>
        )}
      </div>

      <Card className="h-fit overflow-hidden">
        <p className="border-b border-line p-4 font-display text-lg font-bold">Histórico</p>
        {runs === null ? (
          <p className="p-4 text-sm text-muted">Carregando…</p>
        ) : runs.length === 0 ? (
          <p className="p-4 text-sm text-muted">Nenhuma mineração enviada ainda. A promessa dos planos com radar é de duas por semana (segunda e quinta).</p>
        ) : (
          <ul className="divide-y divide-line">
            {runs.map((r) => (
              <li key={r.id} className="p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium">{r.file_name}</p>
                  <span className="font-mono text-xs text-muted tabular">{r.rows_count} linhas</span>
                </div>
                <p className="mt-0.5 font-mono text-xs text-muted">
                  {r.min_date === r.max_date ? fmtDate(r.max_date) : `${fmtDate(r.min_date)} a ${fmtDate(r.max_date)}`} · enviado {new Date(r.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}
                </p>
                {r.notes && <p className="mt-1 text-sm text-muted">{r.notes}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
