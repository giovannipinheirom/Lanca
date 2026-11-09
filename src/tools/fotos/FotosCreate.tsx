import { useCallback, useState, type ReactNode } from "react";
import { ChevronDown, Download, ImagePlus, Palette, Plus, RotateCcw, SlidersHorizontal, Sparkles, Square, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { downloadFile, inputImageSrc } from "../../lib/images";
import type { Aspect, InputImage } from "../../lib/types";
import { cn } from "../../lib/utils";
import { Button, Card, Modal, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";
import { LockCard } from "../../components/LockCard";
import type { ToolViewProps } from "../types";
import { BlockedBanner, ResultCard } from "../ResultCard";
import { useImageRuns } from "../useImageRuns";

const OPTIONS = {
  expression: ["Natural", "Sorriso leve", "Sério", "Confiante", "Pensativo", "Olhar lateral"],
  angle: ["Frontal", "Três quartos (3/4)", "Perfil", "Levemente de baixo", "Close no rosto", "Corpo inteiro"],
  lens: ["35mm ambiente", "50mm natural", "85mm retrato (fundo desfocado)", "Grande angular"],
  lighting: ["Luz natural suave", "Estúdio (softbox)", "Dramática (Rembrandt)", "Contraluz dourado", "Neon", "Preto e branco"],
  scene: ["Estúdio fundo neutro", "Escritório moderno", "Biblioteca clássica", "Rua urbana", "Natureza", "Café", "Palco / evento"],
};
type OptionKey = keyof typeof OPTIONS;
const LABELS: Record<OptionKey, string> = { expression: "Expressão", angle: "Ângulo", lens: "Lente / Foco", lighting: "Iluminação", scene: "Cenário" };
const ASPECTS: Aspect[] = ["4:5", "1:1", "9:16"];
const ASPECT_CLASS: Record<string, string> = { "4:5": "aspect-[4/5]", "1:1": "aspect-square", "9:16": "aspect-[9/16]" };

function Group({ title, children, defaultOpen = false, count }: { title: string; children: ReactNode; defaultOpen?: boolean; count?: number }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-line pt-3">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 text-[11px] font-semibold tracking-wider text-muted uppercase">
        {title}
        {!!count && <span className="rounded-full bg-primary/10 px-1.5 text-primary">{count}</span>}
        <ChevronDown className={cn("ml-auto size-3.5 transition", open && "rotate-180")} />
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

export default function FotosCreate({ goTo, pick, setPick }: ToolViewProps) {
  const { access, refresh } = useApp();
  const [model] = useModel("image");
  const onGenerated = useCallback(() => { refresh().catch(() => {}); }, [refresh]);
  const runs = useImageRuns(onGenerated);

  const [people, setPeople] = useState<InputImage[]>([]);
  const [count, setCount] = useState(4);
  const [aspect, setAspect] = useState<Aspect>("4:5");
  const [prompt, setPrompt] = useState("");
  const [choices, setChoices] = useState<Partial<Record<OptionKey, string>>>({ expression: "Natural" });
  const [preview, setPreview] = useState<string | null>(null);

  if (access.fotos?.status === "locked" && runs.items.length === 0) return <LockCard id="fotos" />;

  const style = pick?.template ?? null;
  const done = runs.items.filter((i) => i.status === "done");

  function generate(n = count) {
    if (!people.length) return toast.error("Envie pelo menos uma foto sua");
    const offset = done.length;
    runs.run(n, (i) => backend.generateImage({
      tool: "fotos",
      model,
      title: style?.name ?? "Foto profissional",
      aspect,
      people,
      template_id: style?.id ?? null,
      expression: choices.expression ?? "",
      angle: choices.angle ?? "",
      lens: choices.lens ?? "",
      lighting: choices.lighting ?? "",
      scene: choices.scene ?? "",
      instructions: prompt,
      variation: offset + i,
    }));
  }

  function newSession() {
    runs.clear();
    setPeople([]);
    setPick(null);
    setPrompt("");
    setChoices({ expression: "Natural" });
  }

  async function downloadAll() {
    for (const item of done) {
      const g = item.generation!;
      await downloadFile(g.file_url!, `foto-${g.id.slice(0, 8)}.jpg`);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="min-w-0">
        <BlockedBanner blocked={runs.blocked} />
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">Estúdio · Fotos Pro</p>
            <h2 className="font-display text-xl font-bold">{done.length ? "Suas fotos estão prontas" : "Monte seu ensaio"}</h2>
            <p className="text-xs text-muted">{style ? style.name : "Personalizado"} · {done.length} {done.length === 1 ? "foto" : "fotos"}</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={newSession}><RotateCcw className="size-3.5" /> Nova sessão</Button>
            {done.length > 0 && <Button size="sm" variant="outline" onClick={downloadAll}><Download className="size-3.5" /> Baixar todas</Button>}
          </div>
        </div>

        {runs.items.length === 0 ? (
          <Card className="p-8">
            <div className="mx-auto max-w-lg text-center">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ImagePlus className="size-5" /></span>
              <p className="mt-3 font-display text-lg font-semibold">Envie sua foto e a IA cria um ensaio profissional</p>
              <p className="mt-1 text-sm text-muted">Funciona melhor com 1 a 4 fotos nítidas do rosto, com luz boa e sem óculos escuros.</p>
              <div className="mt-6 flex justify-center">
                <ImageDrop images={people} onChange={setPeople} max={4} />
              </div>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Button variant="outline" onClick={() => goTo("modelos")}><Palette className="size-4" /> {style ? "Trocar estilo" : "Escolher um estilo pronto"}</Button>
                <Button variant="brand" onClick={() => generate()} disabled={!people.length || runs.busy}><Sparkles className="size-4" /> Gerar {count} fotos</Button>
              </div>
            </div>
          </Card>
        ) : (
          <>
            <h3 className="mb-1 font-display font-semibold">Ativos de Performance</h3>
            <p className="mb-4 text-xs text-muted">{done.length} {done.length === 1 ? "foto" : "fotos"} · clique em Salvar para guardar na biblioteca</p>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {runs.items.map((item) => (
                <ResultCard
                  key={item.key}
                  item={item}
                  aspectClass={ASPECT_CLASS[aspect]}
                  filePrefix="foto"
                  onOpen={setPreview}
                  onChange={(patch) => runs.update(item.key, patch)}
                  onRemove={() => runs.remove(item.key)}
                />
              ))}
            </div>
            <button
              onClick={() => generate()}
              disabled={runs.busy}
              className="mt-6 flex w-full items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-left hover:border-primary/40 hover:bg-surface-2 disabled:opacity-60"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Plus className="size-4" /></span>
              <span>
                <span className="block text-sm font-medium">Gerar mais variações</span>
                <span className="text-xs text-muted">{count} novas fotos · ajustes do painel ao lado</span>
              </span>
            </button>
          </>
        )}
      </div>

      <aside className="xl:sticky xl:top-24 xl:self-start">
        <Card className="space-y-4 p-5">
          <div>
            <p className="flex items-center gap-2 font-display font-semibold"><SlidersHorizontal className="size-4 text-primary" /> Refinar estúdio</p>
            <p className="text-xs text-muted">Ajuste e gere novas variações</p>
          </div>

          {people.length > 0 && (
            <div className="flex items-center gap-3 rounded-xl bg-surface-2 p-2">
              <img src={inputImageSrc(people[0])} alt="" className="size-10 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Referência ativa</p>
                <p className="text-xs text-muted">{people.length} foto(s) · identidade preservada</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 rounded-xl border border-line p-2">
            {style ? <img src={style.image_url} alt="" className="size-10 rounded-lg object-cover" /> : <span className="flex size-10 items-center justify-center rounded-lg bg-surface-2 text-muted"><Palette className="size-4" /></span>}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{style ? style.name : "Estilo livre"}</p>
              <p className="text-xs text-muted">{style ? style.category : "Sem modelo pronto"}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => goTo("modelos")}>Trocar</Button>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold tracking-wider text-muted uppercase">
              Quantidade <span className="text-primary">{count} {count === 1 ? "foto" : "fotos"}</span>
            </div>
            <input type="range" min={1} max={10} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full accent-[var(--primary)]" aria-label="Quantidade de fotos" />
          </div>

          <div>
            <p className="mb-2 flex items-center gap-1 text-[11px] font-semibold tracking-wider text-muted uppercase"><Wand2 className="size-3" /> Prompt livre · faça o que quiser</p>
            <Textarea className="min-h-20" placeholder="Ex: ângulo baixo, contra-luz dourado, expressão séria olhando para o lado, cenário café aconchegante, lente 85mm com bokeh forte..." value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Formato</p>
            <div className="flex gap-1">
              {ASPECTS.map((a) => (
                <button key={a} onClick={() => setAspect(a)} className={cn("h-8 flex-1 rounded-lg border text-xs font-medium", aspect === a ? "border-primary bg-primary/10 text-primary" : "border-line")}>{a}</button>
              ))}
            </div>
          </div>

          {(Object.keys(OPTIONS) as OptionKey[]).map((key) => (
            <Group key={key} title={LABELS[key]} defaultOpen={key === "expression"} count={choices[key] ? 1 : 0}>
              <div className="flex flex-wrap gap-1.5">
                {OPTIONS[key].map((opt) => {
                  const on = choices[key] === opt;
                  return (
                    <button
                      key={opt}
                      onClick={() => setChoices((c) => ({ ...c, [key]: on ? undefined : opt }))}
                      className={cn("rounded-full border px-2.5 py-1 text-xs", on ? "border-primary bg-primary/10 text-primary" : "border-line text-muted hover:text-fg")}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </Group>
          ))}

          {runs.busy ? (
            <Button variant="danger" className="w-full" onClick={runs.stop}><Square className="size-3.5" /> Parar depois da atual</Button>
          ) : (
            <Button variant="brand" size="lg" className="w-full" onClick={() => generate()} disabled={!people.length}>
              <Sparkles className="size-4" /> Gerar {count} {count === 1 ? "foto" : "fotos"}
            </Button>
          )}
          {access.fotos?.status === "trial" && (
            <p className="text-center text-xs text-muted">{access.fotos.trials_left} {access.fotos.trials_left === 1 ? "geração grátis restante" : "gerações grátis restantes"}</p>
          )}
        </Card>
      </aside>

      <Modal open={!!preview} onClose={() => setPreview(null)} title="Foto" wide>
        {preview && <img src={preview} alt="" className="mx-auto max-h-[70vh] rounded-xl" />}
      </Modal>
    </div>
  );
}
