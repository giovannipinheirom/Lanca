import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, X } from "lucide-react";
import { backend } from "../lib/backend";
import { firstWeekSteps, stepsToLive } from "../lib/firstWeek";
import type { Generation, Offer } from "../lib/types";
import { useApp } from "../state/appContext";
import { useRadarAccess } from "../state/useRadarAccess";
import { cn } from "../lib/utils";
import { trackEvent } from "../lib/track";
import { Card } from "./ui";

// Primeira semana guiada no Início (estudo de caso de 11/11/2026): do radar ao anúncio no ar e aos primeiros
// números. O progresso sai da própria conta; some quando tudo está feito ou quando a pessoa esconde.
export function FirstWeek() {
  const { user } = useApp();
  const radarAccess = useRadarAccess();
  const key = `hubia-primeira-semana:${user?.id ?? ""}`;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) === "1"; } catch { return false; } });
  const [data, setData] = useState<{ offers: Offer[]; gens: Generation[] } | null>(null);

  // Medição: cada passo concluído vira um evento, uma vez só
  const doneIds = data ? firstWeekSteps(data.offers, data.gens, radarAccess).filter((s) => s.done).map((s) => s.id).join(",") : "";
  useEffect(() => {
    if (!doneIds) return;
    const seenKey = `${key}:eventos`;
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem(seenKey) ?? "[]"); } catch { /* vazio */ }
    const fresh = doneIds.split(",").filter((id) => !seen.includes(id));
    fresh.forEach((step) => trackEvent("onboarding_step_completed", { step }));
    if (fresh.length) try { localStorage.setItem(seenKey, JSON.stringify([...seen, ...fresh])); } catch { /* sem armazenamento */ }
  }, [doneIds, key]);

  useEffect(() => {
    if (hidden) return;
    Promise.all([backend.listOffers(), backend.listMyGenerations({ limit: 200 })])
      .then(([offers, gens]) => setData({ offers, gens }))
      .catch(() => setData(null));
  }, [hidden]);

  const steps = data ? firstWeekSteps(data.offers, data.gens, radarAccess) : [];
  if (hidden || !data) return null;
  if (steps.every((s) => s.done)) return null;
  const current = steps.find((s) => !s.done)!;
  const left = stepsToLive(steps);
  const done = steps.filter((s) => s.done).length;

  function hide() {
    try { localStorage.setItem(key, "1"); } catch { /* sem armazenamento: some só agora */ }
    setHidden(true);
  }

  return (
    <section aria-labelledby="primeira-semana">
      <Card className="relative p-5 md:p-6">
        <button onClick={hide} className="absolute top-4 right-4 rounded-full p-1.5 text-muted hover:bg-fill hover:text-fg" aria-label="Esconder a primeira semana" title="Esconder">
          <X className="size-4" />
        </button>
        <h2 id="primeira-semana" className="pr-10 font-display text-2xl font-bold">Sua primeira oferta, do radar ao ar</h2>
        <p className="mt-1 text-base text-muted">
          {left > 0
            ? `${left === 1 ? "Falta 1 passo" : `Faltam ${left} passos`} para o seu primeiro anúncio no ar.`
            : "Anúncio no ar. Agora é trazer os números para decidir com dados."}
          <span className="sr-only"> {done} de {steps.length} passos feitos.</span>
        </p>

        <ol className="mt-5 grid gap-2 md:grid-cols-4 md:gap-3 xl:grid-cols-7">
          {steps.map((s, i) => {
            const now = s === current;
            return (
              <li key={s.id} aria-current={now ? "step" : undefined} className={cn("min-w-0 rounded-[14px] p-3.5 md:p-2.5", now ? "bg-primary/8 ring-1 ring-primary/30" : "bg-fill/50")}>
                <div className="flex items-center gap-2">
                  <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs tabular", s.done ? "bg-success text-white" : now ? "bg-primary text-on-primary" : "bg-fill text-muted")}>
                    {s.done ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  <p className={cn("text-sm font-medium", s.done && "text-muted line-through decoration-line-strong")}>
                    <span className="md:hidden">{s.title}</span><span className="hidden whitespace-nowrap md:inline">{s.short}</span>
                  </p>
                </div>
                {/* No celular o detalhe fica dentro do passo; na tela larga, numa faixa embaixo dos cinco */}
                {now && (
                  <div className="md:hidden">
                    <p className="mt-2 text-sm text-muted">{s.text}</p>
                    <Link to={s.href} className="press mt-3 inline-flex h-8 items-center rounded-full bg-primary px-3.5 text-sm text-on-primary hover:brightness-110">{s.cta}</Link>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        <div className="mt-3 hidden items-center justify-between gap-6 rounded-[14px] bg-fill/50 px-4 py-3.5 md:flex">
          <p className="text-sm"><span className="font-medium">{current.title}.</span> <span className="text-muted">{current.text}</span></p>
          <Link to={current.href} className="press inline-flex h-8 shrink-0 items-center rounded-full bg-primary px-3.5 text-sm text-on-primary hover:brightness-110">{current.cta}</Link>
        </div>
      </Card>
    </section>
  );
}
