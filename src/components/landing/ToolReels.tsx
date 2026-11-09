import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import type { ToolId } from "../../lib/types";
import { cn } from "../../lib/utils";

// Um "vídeo" curto para cada ferramenta, feito em código com o Motion (não é MP4). Desenhos abstratos em preto e
// branco do que cada ferramenta entrega, em loop. Só animam na tela; com "menos movimento" ficam no primeiro quadro.

const STEP = 1700; // ms entre um quadro e outro

/** Conta quadros enquanto o vídeo está ativo. */
function useTick(active: boolean, ms = STEP) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setN((x) => x + 1), ms);
    return () => window.clearInterval(id);
  }, [active, ms]);
  return n;
}

const fade = { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: { duration: 0.35 } };
const Bar = ({ w, className }: { w: string; className?: string }) => <span className={cn("block h-2 rounded-full bg-fg/80", className)} style={{ width: w }} />;
const Soft = ({ w, className }: { w: string; className?: string }) => <span className={cn("block h-1.5 rounded-full bg-fg/25", className)} style={{ width: w }} />;
const Hatch = ({ className }: { className?: string }) => (
  <span className={cn("block rounded-[10px] bg-fg/10", className)} style={{ backgroundImage: "repeating-linear-gradient(135deg, color-mix(in oklab, var(--fg) 14%, transparent) 0 2px, transparent 2px 9px)" }} />
);
const Tag = ({ children }: { children: ReactNode }) => <span className="rounded-full border border-fg/20 bg-bg px-2 py-0.5 font-mono text-[10px] text-fg">{children}</span>;

function Criativos({ active }: { active: boolean }) {
  const t = useTick(active);
  const v = t % 3;
  return (
    <div className="flex h-full items-center justify-center gap-4">
      <AnimatePresence mode="wait">
        <motion.div key={v} {...fade} className="flex aspect-square h-[78%] flex-col gap-2 rounded-[14px] border border-line bg-bg p-3 shadow-sm">
          {v === 0 && <><Hatch className="flex-1" /><Bar w="80%" /><Soft w="60%" /><span className="mt-1 h-5 w-16 rounded-full bg-fg" /></>}
          {v === 1 && <><Bar w="90%" className="h-3" /><Bar w="70%" className="h-3" /><Hatch className="flex-1" /><span className="h-5 w-20 rounded-full bg-fg" /></>}
          {v === 2 && <div className="grid flex-1 grid-cols-2 gap-2"><Hatch className="h-full" /><div className="flex flex-col justify-center gap-2"><Bar w="100%" /><Soft w="80%" /><Soft w="60%" /><span className="h-5 w-14 rounded-full bg-fg" /></div></div>}
        </motion.div>
      </AnimatePresence>
      <div className="flex flex-col gap-1.5">{["H1", "H2", "H3"].map((h, i) => <span key={h} className={cn("rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors", i === v ? "bg-fg text-bg" : "bg-fg/10 text-muted")}>{h}</span>)}</div>
    </div>
  );
}

function Carrosseis({ active }: { active: boolean }) {
  const t = useTick(active, 1400);
  const k = t % 5;
  return (
    <div className="flex h-full flex-col justify-center gap-3 overflow-hidden px-4">
      <motion.div className="flex gap-3" animate={{ x: -k * 112 }} transition={{ duration: 0.5, ease: [0.2, 0.8, 0.1, 1] }}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex aspect-[4/5] w-[100px] shrink-0 flex-col justify-between rounded-[14px] border border-line bg-bg p-2.5">
            <span className="font-mono text-[10px] text-muted">{(i % 5) + 1}/5</span>
            {i % 5 === 0 ? <Bar w="90%" className="h-2.5" /> : <div className="space-y-1.5"><Soft w="90%" /><Soft w="70%" /><Soft w="80%" /></div>}
            {i % 5 === 4 ? <span className="h-4 w-12 rounded-full bg-fg" /> : <span className="h-4" />}
          </div>
        ))}
      </motion.div>
      <div className="flex justify-center gap-1.5">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={cn("size-1.5 rounded-full transition-colors", i === k ? "bg-fg" : "bg-fg/20")} />)}</div>
    </div>
  );
}

const WORDS = ["Férias", "chegando", "e", "o", "calendário", "de", "2027", "em", "branco?"];
function Videos({ active }: { active: boolean }) {
  const t = useTick(active, 420);
  const shown = active ? (t % (WORDS.length + 3)) : WORDS.length;
  return (
    <div className="flex h-full items-center justify-center gap-4">
      <div className="relative flex aspect-[9/16] h-[86%] flex-col justify-end overflow-hidden rounded-[14px] bg-fg p-2.5">
        <span className="absolute inset-x-6 top-5 bottom-16 rounded-full bg-bg/15" />
        <p className="relative min-h-10 text-center text-[11px] leading-tight font-semibold text-bg">{WORDS.slice(0, Math.min(shown, WORDS.length)).join(" ")}</p>
        <span className="relative mt-2 block h-1 rounded-full bg-bg/25"><motion.span className="block h-full rounded-full bg-bg" animate={{ width: `${(Math.min(shown, WORDS.length) / WORDS.length) * 100}%` }} transition={{ duration: 0.3 }} /></span>
      </div>
      <div className="w-24 space-y-2">
        <p className="font-mono text-[10px] text-muted">Roteiro</p>
        {["Gancho", "Dor", "Mecanismo", "Chamada"].map((s, i) => <p key={s} className={cn("rounded-full px-2 py-0.5 text-[11px] transition-colors", Math.floor((Math.min(shown, WORDS.length) / WORDS.length) * 3.99) === i ? "bg-fg text-bg" : "text-muted")}>{s}</p>)}
      </div>
    </div>
  );
}

function Thumbnails({ active }: { active: boolean }) {
  const t = useTick(active);
  const b = t % 2 === 1;
  return (
    <div className="flex h-full items-center justify-center">
      <AnimatePresence mode="wait">
        <motion.div key={b ? "b" : "a"} {...fade} className={cn("relative flex aspect-video w-[78%] items-center overflow-hidden rounded-[14px] p-4", b ? "bg-fg text-bg" : "border border-line bg-bg text-fg")}>
          <div className={cn("flex-1 font-display leading-none font-extrabold", b ? "text-2xl" : "text-xl")}>{b ? "O ANO TODO EM 1 TARDE" : "2027 PRONTO"}</div>
          <span className={cn("ml-2 size-16 shrink-0 rounded-full", b ? "bg-bg/25" : "bg-fg/15")} />
          <span className="absolute top-2 right-2"><Tag>{b ? "B" : "A"}</Tag></span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Paginas({ active }: { active: boolean }) {
  return (
    <div className="flex h-full justify-center overflow-hidden pt-4">
      <div className="w-[62%] overflow-hidden rounded-t-xl border border-b-0 border-line bg-bg">
        <motion.div
          className="space-y-3 p-3"
          animate={active ? { y: [0, 0, -150, -150, 0] } : { y: 0 }}
          transition={active ? { duration: 7, times: [0, 0.12, 0.55, 0.85, 1], repeat: Infinity, ease: [0.6, 0, 0.15, 1] } : { duration: 0 }}
        >
          <div className="space-y-1.5"><Bar w="85%" className="h-3" /><Soft w="70%" /><span className="mt-2 block h-5 w-20 rounded-full bg-fg" /></div>
          <Hatch className="h-16" />
          <div className="grid grid-cols-3 gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="h-10 rounded-[10px] bg-fg/10" />)}</div>
          <div className="rounded-[10px] border border-line p-2"><Bar w="40%" /><Soft w="70%" className="mt-1.5" /><span className="mt-2 block h-5 w-24 rounded-full bg-fg" /></div>
          <div className="space-y-1.5">{[0, 1, 2].map((i) => <Soft key={i} w={`${90 - i * 10}%`} />)}</div>
        </motion.div>
      </div>
    </div>
  );
}

const LINES: [string, string][] = [["H1 · dor", "Férias chegando e o 2027 em branco?"], ["H2 · mecanismo", "Um tema por mês, pronto para imprimir."], ["H3 · preço", "Menos que um lanche pelo ano inteiro."]];
function Copies({ active }: { active: boolean }) {
  const t = useTick(active, 1300);
  const n = active ? (t % 4) + 1 : 3;
  return (
    <div className="flex h-full flex-col justify-center gap-2.5 px-5">
      {LINES.map(([tag, text], i) => (
        <div key={tag} className={cn("rounded-[14px] border border-line bg-bg px-3 py-2 transition-opacity duration-300", i < n ? "opacity-100" : "opacity-0")}>
          <p className="font-mono text-[10px] text-muted">{tag}</p>
          <motion.p className="overflow-hidden text-[12px] whitespace-nowrap" animate={{ width: i < n ? "100%" : "0%" }} transition={{ duration: active ? 0.9 : 0, ease: "linear" }}>{text}</motion.p>
        </div>
      ))}
    </div>
  );
}

function Influencer({ active }: { active: boolean }) {
  const t = useTick(active);
  const s = t % 3;
  const scene = ["Sala de aula", "Cozinha", "Escritório"][s];
  return (
    <div className="flex h-full items-center justify-center gap-4">
      <div className="relative aspect-[4/5] h-[84%] overflow-hidden rounded-[14px] border border-line">
        <AnimatePresence>
          <motion.span key={s} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
            {s === 0 && <Hatch className="h-full rounded-none" />}
            {s === 1 && <span className="block h-full bg-fg/10" style={{ backgroundImage: "repeating-linear-gradient(0deg, color-mix(in oklab, var(--fg) 12%, transparent) 0 1px, transparent 1px 14px)" }} />}
            {s === 2 && <span className="block h-full bg-fg/5" />}
          </motion.span>
        </AnimatePresence>
        <span className="absolute bottom-[-12%] left-1/2 h-[46%] w-[70%] -translate-x-1/2 rounded-t-full bg-fg" />
        <span className="absolute top-[24%] left-1/2 size-[30%] -translate-x-1/2 rounded-full bg-fg" />
      </div>
      <div className="space-y-2">
        <Tag>{scene}</Tag>
        <p className="font-mono text-[10px] text-muted">rosto com consentimento</p>
      </div>
    </div>
  );
}

function Fotos({ active }: { active: boolean }) {
  const t = useTick(active);
  const s = t % 3;
  return (
    <div className="flex h-full items-center justify-center">
      <div className={cn("relative flex aspect-[4/3] w-[72%] items-end justify-center overflow-hidden rounded-[14px] pb-6 transition-colors duration-500", s === 0 ? "bg-fg/5" : s === 1 ? "bg-fg/15" : "bg-fg")}>
        <span className={cn("absolute inset-x-0 bottom-0 h-1/3 transition-colors duration-500", s === 2 ? "bg-bg/10" : "bg-fg/10")} />
        <div className={cn("relative flex aspect-[3/4] w-[28%] flex-col justify-between rounded-[8px] p-2 shadow-md", s === 2 ? "bg-bg" : "bg-fg")}>
          <Bar w="80%" className={s === 2 ? "" : "bg-bg/80"} />
          <span className={cn("block h-1.5 w-1/2 rounded-full", s === 2 ? "bg-fg/30" : "bg-bg/40")} />
        </div>
        {active && <motion.span key={t} className="pointer-events-none absolute inset-y-0 w-1/4 bg-white/25 blur-md" initial={{ x: "-150%" }} animate={{ x: "450%" }} transition={{ duration: 1.1, ease: "easeOut" }} />}
        <span className="absolute top-2 right-2"><Tag>{["Estúdio", "Mesa", "Escuro"][s]}</Tag></span>
      </div>
    </div>
  );
}

function Slides({ active }: { active: boolean }) {
  const t = useTick(active);
  const k = t % 6;
  return (
    <div className="flex h-full items-center justify-center">
      <div className="relative aspect-video w-[72%]">
        {[2, 1].map((d) => <span key={d} className="absolute inset-0 rounded-[14px] border border-line bg-bg" style={{ transform: `translate(${d * 6}px, ${d * 6}px)` }} />)}
        <AnimatePresence mode="popLayout">
          <motion.div
            key={k}
            className="absolute inset-0 flex flex-col justify-between rounded-[14px] border border-line bg-bg p-3"
            initial={{ x: 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -40, opacity: 0 }}
            transition={{ duration: 0.4, ease: [0.2, 0.8, 0.1, 1] }}
          >
            <span className="font-mono text-[10px] text-muted">{k + 1}/6</span>
            {k % 2 === 0 ? <div className="space-y-1.5"><Bar w="70%" className="h-3" /><Soft w="50%" /></div> : <div className="grid grid-cols-2 gap-2"><Hatch className="h-10" /><div className="space-y-1.5"><Soft w="100%" /><Soft w="80%" /><Soft w="90%" /></div></div>}
            <span />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

const REELS: Record<ToolId, (p: { active: boolean }) => ReactNode> = {
  criativos: Criativos, carrosseis: Carrosseis, videos: Videos, thumbnails: Thumbnails, paginas: Paginas,
  copies: Copies, influencer: Influencer, fotos: Fotos, slides: Slides,
};

function Reel({ id, name, description, reduced }: { id: ToolId; name: string; description: string; reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const Draw = REELS[id];
  return (
    <article className="flex flex-col">
      <div ref={ref} aria-hidden="true" className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-surface-2">
        <Draw active={inView && !reduced} />
      </div>
      <h3 className="mt-4 font-display text-xl font-bold">{name}</h3>
      <p className="mt-1 text-base text-muted">{description}</p>
    </article>
  );
}

export function ToolReels({ items, reduced }: { items: { id: ToolId; name: string; description: string }[]; reduced: boolean }) {
  return (
    <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((t) => <Reel key={t.id} id={t.id} name={t.name} description={t.description} reduced={reduced} />)}
    </div>
  );
}
