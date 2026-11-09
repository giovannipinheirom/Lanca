import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView } from "motion/react";
import { ArrowRight, ArrowUp, Square } from "lucide-react";
import { TOOL_META } from "../../lib/catalog";

// Dois blocos lado a lado (referência: a seção "AI where your team works" da Notion, pedida em 09/11/2026):
// Criativos, com uma peça real gerada na plataforma, e Páginas, com um modelo real de página do app rolando dentro
// da janela. Em cada um, uma barra flutuante mostra o que acontece ali (gerar variações, pedir um ajuste à IA).

const PAGE_W = 1280;
const PAGE_H = 2600;

function Card({ eyebrow, title, href, children }: { eyebrow: string; title: string; href: string; children: ReactNode }) {
  return (
    <article className="flex flex-col overflow-hidden rounded-3xl bg-surface-2/60 ring-1 ring-line">
      <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6 md:px-8 md:pt-8">
        <div>
          <p className="text-sm text-muted">{eyebrow}</p>
          <h3 className="mt-1.5 font-display text-xl font-bold md:text-2xl">{title}</h3>
        </div>
        <a href={href} aria-label={`Ver ${eyebrow}`} className="press inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-fg text-bg"><ArrowRight className="size-4" /></a>
      </div>
      <div className="relative mt-6 flex-1 px-4 sm:mt-8 sm:px-6 md:px-8">{children}</div>
    </article>
  );
}

function Bars({ active }: { active: boolean }) {
  return (
    <span aria-hidden="true" className="flex h-5 items-center gap-[3px]">
      {Array.from({ length: 14 }, (_, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-fg/70"
          initial={{ height: 6 }}
          animate={active ? { height: [6, 6 + ((i * 7) % 13), 6] } : { height: 6 + ((i * 7) % 13) / 2 }}
          transition={active ? { duration: 0.9, repeat: Infinity, delay: i * 0.06 } : { duration: 0 }}
        />
      ))}
    </span>
  );
}

export function FeatureDuo({ reduced, appName }: { reduced: boolean; appName: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.25 });
  const live = inView && !reduced;
  const CIcon = TOOL_META.criativos.icon;
  const PIcon = TOOL_META.paginas.icon;
  return (
    <div ref={ref} className="grid gap-6 lg:grid-cols-2">
      <Card eyebrow="Criativos" title="Anúncios prontos, com o DNA da oferta." href="#ferramentas">
        <div className="relative h-[360px] overflow-hidden rounded-t-2xl sm:h-[420px] bg-bg shadow-[0_24px_60px_-36px_rgba(14,14,12,0.45)] ring-1 ring-line md:h-[460px]">
          <div className="flex items-center gap-2 px-5 pt-5">
            <CIcon className="size-5" />
            <p className="font-display text-xl font-bold">Criativos</p>
          </div>
          <div className="mt-2 flex gap-2 px-5 text-xs">
            <span className="rounded-full bg-surface-2 px-2.5 py-1">Calendário 2027</span>
            <span className="rounded-full border border-line px-2.5 py-1 text-muted">4:5</span>
            <span className="rounded-full border border-line px-2.5 py-1 text-muted">H1 · H2 · H3</span>
          </div>
          <div className="mt-4 grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3 px-5">
            <img src="/landing/criativos/protetor-solar.jpg" alt="Criativo gerado na plataforma: anúncio de protetor solar" loading="lazy" className="aspect-[4/5] w-full rounded-xl object-cover ring-1 ring-line" />
            <div className="flex flex-col gap-3">
              <img src="/landing/criativos/5-perguntas.jpg" alt="" loading="lazy" className="aspect-[4/5] w-full rounded-xl object-cover ring-1 ring-line" />
              <img src="/landing/criativos/preco-valor.jpg" alt="" loading="lazy" className="aspect-[4/5] w-full rounded-xl object-cover ring-1 ring-line" />
            </div>
          </div>
          <div className="absolute inset-x-5 bottom-5 flex items-center gap-3 rounded-full bg-bg px-5 py-3 shadow-[0_12px_30px_-12px_rgba(14,14,12,0.35)] ring-1 ring-line">
            <span className="min-w-0 flex-1 truncate text-sm">Gerando 4 variações da H2</span>
            <Bars active={live} />
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-surface-2"><Square className="size-3 fill-fg" /></span>
          </div>
        </div>
      </Card>

      <Card eyebrow="Páginas" title="A página de vendas, pronta para publicar." href="#ferramentas">
        <div className="relative h-[360px] overflow-hidden rounded-t-2xl sm:h-[420px] bg-bg shadow-[0_24px_60px_-36px_rgba(14,14,12,0.45)] ring-1 ring-line md:h-[460px]">
          <div className="flex h-10 items-center gap-2 border-b border-line px-4">
            <PIcon className="size-4" />
            <span className="truncate font-mono text-xs text-muted">{appName.toLowerCase()}.app/p/jardinagem</span>
            <span className="ml-auto rounded-full bg-fg px-2.5 py-0.5 text-[11px] text-bg">Publicada</span>
          </div>
          <PagePreview live={live} />
          <div className="absolute inset-x-5 bottom-5 flex items-center gap-3 rounded-full bg-bg py-2 pr-2 pl-5 shadow-[0_12px_30px_-12px_rgba(14,14,12,0.35)] ring-1 ring-line">
            <span className="min-w-0 flex-1 truncate text-sm">Deixe a garantia mais visível</span>
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-fg text-bg"><ArrowUp className="size-4" /></span>
          </div>
        </div>
      </Card>
    </div>
  );
}

/** Um modelo real de página do app (public/page-templates), em escala, rolando devagar. */
function PagePreview({ live }: { live: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(560 / PAGE_W);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / PAGE_W));
    ro.observe(el);
    setScale(el.clientWidth / PAGE_W);
    return () => ro.disconnect();
  }, []);
  const travel = -(PAGE_H - 900) * scale;
  return (
    <div ref={box} className="relative h-[calc(100%-2.5rem)] overflow-hidden">
      <motion.div
        className="absolute top-0 left-0 origin-top-left"
        style={{ width: PAGE_W, height: PAGE_H, scale }}
        animate={live ? { y: [0, 0, travel, travel, 0] } : { y: 0 }}
        transition={live ? { duration: 22, times: [0, 0.08, 0.6, 0.75, 1], repeat: Infinity, ease: [0.6, 0, 0.15, 1] } : { duration: 0 }}
      >
        <iframe
          src="/page-templates/jardinagem.html"
          title="Página gerada no app (modelo Jardinagem)"
          loading="lazy"
          tabIndex={-1}
          sandbox=""
          className="pointer-events-none h-full w-full border-0 bg-white"
        />
      </motion.div>
    </div>
  );
}
