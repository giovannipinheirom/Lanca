import { useMemo } from "react";
import { Sparkles } from "lucide-react";
import type { CarouselKind } from "../../lib/types";
import { Button } from "../../components/ui";
import type { ToolViewProps } from "../types";
import { SlideView } from "./SlideView";
import { buildSlides, emptyData, SAMPLE_SCRIPT, SAMPLE_SLIDES, SLIDE_TEMPLATES, TEMPLATES } from "./templates";

// Aba Templates dos Carrosséis e dos Slides: prévia de 3 slides de cada template com texto de exemplo
export function CarouselTemplateGallery({ goTo, setPick, kind = "carrossel" }: ToolViewProps & { kind?: CarouselKind }) {
  const slidesMode = kind === "slides";
  const previews = useMemo(
    () => (slidesMode ? SLIDE_TEMPLATES : TEMPLATES).map((t) => ({ t, slides: buildSlides(t.id, slidesMode ? SAMPLE_SLIDES : SAMPLE_SCRIPT) })),
    [slidesMode],
  );
  const data = { ...emptyData("Seu Nome", "seuperfil") };

  function use(id: string, name: string) {
    setPick({
      template: { id, tool_id: slidesMode ? "slides" : "carrosseis", name, category: "", description: "", image_url: "", prompt: "", uses: 0, sort: 0, active: true, likes: 0 },
      mode: "base",
    });
    goTo("criar");
  }

  return (
    <div className="space-y-4">
      {previews.map(({ t, slides }) => (
        <div key={t.id} className="rounded-2xl border border-line bg-surface p-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-display font-semibold">{t.name}</p>
              <p className="text-sm text-muted">{t.description}</p>
            </div>
            <Button size="sm" onClick={() => use(t.id, t.name)}><Sparkles className="size-3.5" /> Usar este</Button>
          </div>
          <div className="scroll-thin flex gap-3 overflow-x-auto pb-1">
            {slides.map((s) => (
              <div key={s.id} className="shrink-0 overflow-hidden rounded-xl border border-line">
                <SlideView slide={s} data={data} format={slidesMode ? "16:9" : "4:5"} width={slidesMode ? 300 : 200} />
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="text-xs text-muted">Novos templates entram no código (src/tools/carrosseis/templates.ts). Em todos dá para trocar cores, fontes, imagens e posições no editor.</p>
    </div>
  );
}
