import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../../state/appContext";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import type { Aspect, CarouselKind, Generation, InputImage } from "../../lib/types";
import { creditsLabel } from "../../lib/offers";
import { errorMessage } from "../../lib/utils";
import { Button, Modal, Spinner, Tabs, Textarea } from "../../components/ui";
import { ImageDrop } from "../../components/ImageDrop";

type Source = "computador" | "ia" | "biblioteca";

// Escolher imagem para o carrossel: enviar do computador, gerar com IA ou pegar da Biblioteca
export function ImagePicker({ open, onClose, onPick, aspect, title = "Adicionar imagem", kind = "carrossel" }: {
  open: boolean;
  onClose: () => void;
  onPick: (url: string) => void;
  aspect: Aspect;
  title?: string;
  kind?: CarouselKind;
}) {
  const toolId = kind === "slides" ? "slides" : "carrosseis";
  const { profile, plan, toolById, access, refresh } = useApp();
  const [imageModel] = useModel("image");
  const [tab, setTab] = useState<Source>("computador");
  const [upload, setUpload] = useState<InputImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [library, setLibrary] = useState<Generation[] | null>(null);

  useEffect(() => {
    if (open && tab === "biblioteca" && !library) {
      backend.listMyGenerations({ limit: 80 }).then((l) => setLibrary(l.filter((g) => g.kind === "image" && g.file_url))).catch(() => setLibrary([]));
    }
  }, [open, tab, library]);

  async function send(list: InputImage[]) {
    setUpload(list);
    if (!list[0]) return;
    setBusy(true);
    try {
      onPick(await backend.uploadAsset(list[0], "carrosseis"));
      setUpload([]);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function generate() {
    setBusy(true);
    try {
      const g = await backend.carouselImage({ kind, model: imageModel, prompt, aspect });
      if (g.file_url) onPick(g.file_url);
      refresh().catch(() => {});
      setPrompt("");
      setLibrary(null);
      onClose();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const acc = access[toolId];
  const cost = profile?.role === "admin" ? "Administrador: sem custo." : acc?.status === "trial" ? "Usa uma geração grátis." : plan?.byok ? "Usa a sua chave de API." : `Custa ${creditsLabel(toolById(toolId)?.extra_credit_cost ?? 1)}.`;

  return (
    <Modal open={open} onClose={() => !busy && onClose()} title={title} wide>
      <Tabs value={tab} onChange={setTab} items={[{ value: "computador", label: "Do computador" }, { value: "ia", label: "Gerar com IA" }, { value: "biblioteca", label: "Da biblioteca" }]} />
      <div className="mt-4">
        {tab === "computador" && (
          <div className="flex flex-col items-center gap-2">
            <ImageDrop images={upload} onChange={send} large keepPng label={busy ? "Enviando..." : undefined} />
          </div>
        )}
        {tab === "ia" && (
          <div className="space-y-3">
            <Textarea className="min-h-24" placeholder="Ex.: Thomas Edison no laboratório à noite, luz de lâmpada, clima cinematográfico" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted">Formato {aspect}, sem texto na imagem. {cost}</p>
              <Button variant="brand" onClick={generate} loading={busy} disabled={prompt.trim().length < 3}><Sparkles className="size-4" /> Gerar imagem</Button>
            </div>
          </div>
        )}
        {tab === "biblioteca" && (
          !library ? <div className="flex justify-center py-8"><Spinner /></div>
            : library.length === 0 ? <p className="py-8 text-center text-sm text-muted">Nenhuma imagem gerada ainda.</p>
              : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {library.map((g) => (
                    <button key={g.id} onClick={() => { onPick(g.file_url!); onClose(); }} className="overflow-hidden rounded-xl border border-line hover:border-primary">
                      <img src={g.thumb_url ?? g.file_url!} alt={g.title} className="aspect-square w-full object-cover" />
                    </button>
                  ))}
                </div>
              )
        )}
      </div>
    </Modal>
  );
}
