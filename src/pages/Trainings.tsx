import { useEffect, useState } from "react";
import { GraduationCap, PlayCircle } from "lucide-react";
import { backend } from "../lib/backend";
import type { Training } from "../lib/types";
import { cn, embedUrl } from "../lib/utils";
import { EmptyState, PageHeader, Spinner } from "../components/ui";

export default function Trainings() {
  const [items, setItems] = useState<Training[] | null>(null);
  const [current, setCurrent] = useState<Training | null>(null);

  useEffect(() => {
    backend.listTrainings().then((list) => {
      const visible = list.filter((t) => t.published);
      setItems(visible);
      setCurrent(visible[0] ?? null);
    }).catch(() => setItems([]));
  }, []);

  return (
    <div>
      <PageHeader title="Treinamentos" eyebrow="Aulas" subtitle="Como usar o radar, as ofertas e as ferramentas, passo a passo." />
      {!items ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : items.length === 0 ? (
        <EmptyState icon={<GraduationCap className="size-5" />} title="Nenhuma aula publicada ainda" text="As aulas cadastradas na Administração aparecem aqui." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div>
            {current && (
              <>
                <div className="aspect-video overflow-hidden rounded-2xl border border-line bg-black">
                  <iframe src={embedUrl(current.video_url)} title={current.title} className="size-full" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
                </div>
                <h2 className="mt-4 font-display text-lg font-bold">{current.title}</h2>
                <p className="mt-1 text-sm whitespace-pre-line text-muted">{current.description}</p>
              </>
            )}
          </div>
          <div className="space-y-2">
            {items.map((t, i) => (
              <button
                key={t.id}
                onClick={() => setCurrent(t)}
                className={cn("flex w-full items-start gap-3 rounded-xl border p-3 text-left transition", current?.id === t.id ? "border-primary bg-primary/5" : "border-line bg-surface hover:bg-surface-2")}
              >
                <PlayCircle className={cn("mt-0.5 size-5 shrink-0", current?.id === t.id ? "text-primary" : "text-muted")} />
                <div className="min-w-0">
                  <p className="font-mono text-xs text-muted">Aula {String(i + 1).padStart(2, "0")}</p>
                  <p className="text-sm font-medium">{t.title}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
