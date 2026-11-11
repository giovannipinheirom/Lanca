import { useState } from "react";
import { AlertTriangle, Check, CheckCircle2, Copy as CopyIcon, Download, XCircle } from "lucide-react";
import type { CopyResult } from "../../lib/types";
import { cn } from "../../lib/utils";
import { Card } from "../../components/ui";
import { copyText } from "./clipboard";
import { findGeneric } from "../../lib/genericity";
import { downloadText, metaAdText, slug } from "../../lib/exportKit";

// Mostra a copy respeitando quebras de linha, **negrito** e subtítulos em CAIXA ALTA
export function RichText({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn("space-y-1 text-sm leading-relaxed", className)}>
      {text.split("\n").map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-2" />;
        const heading = line.length > 3 && line.length < 80 && /[A-ZÀ-Ú]/.test(line) && line === line.toUpperCase() && !line.includes("**");
        if (heading) return <p key={i} className="pt-2 text-xs font-semibold text-primary">{line}</p>;
        const parts = line.split(/(\*\*.+?\*\*)/g);
        return (
          <p key={i}>
            {parts.map((p, j) => (p.startsWith("**") && p.endsWith("**") ? <strong key={j}>{p.slice(2, -2)}</strong> : p))}
          </p>
        );
      })}
    </div>
  );
}

function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={async () => { await copyText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-fg"
    >
      {done ? <Check className="size-3.5 text-success" /> : <CopyIcon className="size-3.5" />} {label}
    </button>
  );
}

// Frases prontas que escaparam: marcadas com a dica de troca, para ninguém publicar texto com cara de IA
function GenericNotice({ texts }: { texts: string[] }) {
  const hits = findGeneric(texts.join("\n"));
  if (!hits.length) return null;
  return (
    <Card className="p-5">
      <p className="flex items-center gap-2 font-display font-semibold"><AlertTriangle className="size-4 text-warning" /> {hits.length === 1 ? "1 frase pronta" : `${hits.length} frases prontas`} para trocar antes de publicar</p>
      <ul className="mt-3 space-y-2 text-sm">
        {hits.map((h) => (
          <li key={h.phrase}><span className="rounded-full bg-warning/14 px-2 py-0.5 text-warning">{h.phrase}</span> <span className="text-muted">{h.tip}</span></li>
        ))}
      </ul>
    </Card>
  );
}

export function CopyContent({ result }: { result: CopyResult }) {
  return (
    <div className="space-y-5">
      {/* De onde veio: o que entrou na geração (o estudo pede ver o que entrou e o que saiu) */}
      {result.origem && (
        <p className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-fill px-2.5 py-1 text-muted">Escrita com o DNA de <span className="text-fg">{result.origem.oferta}</span></span>
          {result.angle?.title && <span className="rounded-full bg-fill px-2.5 py-1 text-muted">Ângulo <span className="text-fg">{result.angle.title}</span></span>}
          <span className="rounded-full bg-fill px-2.5 py-1 text-muted">{result.origem.voz ? "Na sua voz" : "Sem exemplos da sua voz (preencha \"Sua voz\" no DNA)"}</span>
        </p>
      )}
      <GenericNotice texts={[result.main, ...result.variations.map((v) => v.text)]} />
      <Card className="p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted font-mono">Versão principal</p>
          <div className="flex flex-wrap items-center gap-1">
            <CopyButton text={result.main} />
            {/* Exportar sem prender: texto principal, variações, títulos e descrições nos campos do Gerenciador */}
            <CopyButton text={metaAdText(result)} label="Copiar para o Meta" />
            <button
              onClick={() => downloadText(`${slug(result.title || "copy")}.txt`, metaAdText(result))}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-fg"
            >
              <Download className="size-3.5" /> .txt
            </button>
          </div>
        </div>
        <RichText text={result.main} />
      </Card>

      {result.variations.length > 0 && (
        <section>
          <p className="mb-2 font-display font-semibold">Variações A/B</p>
          <p className="mb-3 text-xs text-muted">Teste mais de uma versão: mude o gancho e mantenha a oferta. Em anúncios, o Meta pede pelo menos 5 textos diferentes.</p>
          <div className="grid gap-3 md:grid-cols-2">
            {result.variations.map((v, i) => (
              <Card key={i} className="p-4">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-primary">{v.label}</p>
                  <CopyButton text={v.text} />
                </div>
                <RichText text={v.text} className="text-[13px]" />
              </Card>
            ))}
          </div>
        </section>
      )}

      {result.checklist.length > 0 && (
        <Card className="p-5">
          <p className="mb-3 font-display font-semibold">Checklist de qualidade</p>
          <ul className="space-y-2">
            {result.checklist.map((c, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                {c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-warning" />}
                <span>
                  <span className="font-medium">{c.item}</span>
                  {c.note && <span className="text-muted"> — {c.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
