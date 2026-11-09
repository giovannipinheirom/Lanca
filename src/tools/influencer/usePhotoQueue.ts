import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useApp } from "../../state/appContext";
import { useModel } from "../../state/models";
import { backend } from "../../lib/backend";
import { GenerationError, type InputImage } from "../../lib/types";
import { errorMessage } from "../../lib/utils";

// Fila de fotos do influencer: uma por vez (a primeira foto de rosto vira referência das próximas)
export function usePhotoQueue(onPhoto: () => void) {
  const { refresh } = useApp();
  const [model] = useModel("image");
  const navigate = useNavigate();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const stopRef = useRef(false);

  const run = useCallback(async (influencerId: string, shots: string[], opts: { style: string; instructions: string; product: InputImage | null }) => {
    stopRef.current = false;
    let done = 0;
    setProgress({ done, total: shots.length });
    for (const tag of shots) {
      if (stopRef.current) break;
      try {
        await backend.influencerPhoto({ model, influencer_id: influencerId, tag, style: opts.style, instructions: opts.instructions, product: tag === "produto" ? opts.product : null });
        done += 1;
        setProgress({ done, total: shots.length });
        onPhoto();
      } catch (e) {
        const msg = errorMessage(e);
        if (e instanceof GenerationError && ["NO_CREDITS", "TOOL_LOCKED", "MISSING_USER_KEY"].includes(e.code ?? "")) {
          toast.error(msg, { action: { label: e.code === "MISSING_USER_KEY" ? "Cadastrar chave" : "Ver planos", onClick: () => navigate(e.code === "MISSING_USER_KEY" ? "/configuracoes?aba=api" : "/configuracoes?aba=plano") } });
          break;
        }
        toast.error(msg);
      }
    }
    setProgress(null);
    refresh().catch(() => {});
    if (done) toast.success(`${done} ${done === 1 ? "foto gerada" : "fotos geradas"}!`);
  }, [model, navigate, onPhoto, refresh]);

  return { run, progress, stop: () => { stopRef.current = true; } };
}
