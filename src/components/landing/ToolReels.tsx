import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView } from "motion/react";
import { TOOL_META } from "../../lib/catalog";
import type { ToolId } from "../../lib/types";
import { cn } from "../../lib/utils";

// Um "vídeo" curto para cada ferramenta, feito em código com o Motion (não é MP4). Cada um é uma miniatura da tela
// real da ferramenta: os mesmos campos do app sendo preenchidos, o clique em gerar e o resultado. As imagens dos
// criativos são peças reais geradas na plataforma. Só anima na tela; com "menos movimento" mostra o quadro final.

const VW = 560; // tela virtual de cada miniatura
const VH = 420;
const PERIOD = 8.5; // segundos de cada ciclo
const TYPE_END = 3.2;
const CLICK = 3.5;
const READY = 4.5;

/** Relógio do vídeo em segundos (0 a PERIOD), parado no quadro final quando inativo. */
function useClock(active: boolean) {
  const [t, setT] = useState(PERIOD * 0.97);
  useEffect(() => {
    if (!active) { setT(PERIOD * 0.97); return; }
    const t0 = performance.now();
    const id = window.setInterval(() => setT(((performance.now() - t0) / 1000) % PERIOD), 70);
    return () => window.clearInterval(id);
  }, [active]);
  return t;
}

type Field = { label: string; value: string; chips?: string[] };

function MiniTool({ id, t, fields, cta, output }: { id: ToolId; t: number; fields: Field[]; cta: string; output: ReactNode }) {
  const Icon = TOOL_META[id].icon;
  const per = TYPE_END / fields.length;
  const state = t < CLICK ? "idle" : t < READY ? "loading" : "ready";
  return (
    <div className="flex h-full flex-col bg-bg text-fg">
      <div className="flex h-10 items-center gap-2 border-b border-line px-4">
        <Icon className="size-4" />
        <span className="text-sm font-semibold">{TOOL_META[id].menuLabel}</span>
        <span className="ml-auto rounded-full bg-surface-2 px-2.5 py-0.5 font-mono text-[11px] text-muted">300 créditos</span>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[200px_minmax(0,1fr)]">
        <div className="space-y-2.5 border-r border-line p-3.5">
          {fields.map((f, k) => {
            const a = k * per;
            const n = Math.round(f.value.length * Math.min(1, Math.max(0, (t - a) / (per * 0.85))));
            const typing = n > 0 && n < f.value.length;
            return (
              <div key={f.label}>
                <p className="text-[10px] font-medium text-muted">{f.label}</p>
                {f.chips ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {f.chips.map((c) => <span key={c} className={cn("rounded-full border px-2 py-0.5 text-[10px]", c === f.value && t > a ? "border-fg bg-fg text-bg" : "border-line text-muted")}>{c}</span>)}
                  </div>
                ) : (
                  <div className={cn("mt-1 min-h-7 rounded-[8px] border bg-surface px-2 py-1 text-[11px] leading-snug", typing ? "border-fg" : "border-line")}>
                    {f.value.slice(0, n)}{typing && <span className="ml-px inline-block h-3 w-px translate-y-0.5 bg-fg" />}
                  </div>
                )}
              </div>
            );
          })}
          <div className={cn("mt-1 flex h-8 items-center justify-center rounded-full bg-fg text-[11px] font-semibold text-bg transition-transform", t >= CLICK && t < CLICK + 0.25 && "scale-95")}>
            {state === "loading" ? "Gerando…" : cta}
          </div>
        </div>
        <div className="relative min-w-0 overflow-hidden p-3.5">
          {state === "idle" && <p className="flex h-full items-center justify-center text-[11px] text-muted">O resultado aparece aqui</p>}
          {state === "loading" && (
            <div className="grid h-full grid-cols-2 gap-2.5">
              {[0, 1, 2, 3].map((i) => <motion.span key={i} className="rounded-[10px] bg-surface-2" animate={{ opacity: [0.5, 1, 0.5] }} transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.1 }} />)}
            </div>
          )}
          {state === "ready" && output}
        </div>
      </div>
    </div>
  );
}

const pop = (i: number) => ({ initial: { opacity: 0, scale: 0.94, y: 8 }, animate: { opacity: 1, scale: 1, y: 0 }, transition: { duration: 0.4, delay: i * 0.12 } });
const IMG = "/landing/criativos/";

function Criativos({ t }: { t: number }) {
  return (
    <MiniTool id="criativos" t={t} cta="Gerar criativos · 4 créditos"
      fields={[
        { label: "Headline", value: "Seu 2027 planejado numa tarde" },
        { label: "Sub-headline", value: "Um tema por mês, pronto para imprimir" },
        { label: "Formato", value: "4:5", chips: ["1:1", "4:5", "9:16"] },
        { label: "Variações por copy", value: "4", chips: ["1", "2", "4"] },
      ]}
      output={
        <div className="grid h-full grid-cols-2 gap-2.5">
          {["protetor-solar", "5-perguntas", "quanto-dinheiro", "preco-valor"].map((n, i) => (
            <motion.img key={n} {...pop(i)} src={`${IMG}${n}.jpg`} alt="" className="h-full w-full rounded-[10px] border border-line object-cover" />
          ))}
        </div>
      }
    />
  );
}

function Carrosseis({ t, kind = "carrosseis" }: { t: number; kind?: "carrosseis" | "slides" }) {
  const slides = kind === "slides";
  const items = slides
    ? ["Calendário 2027", "Por que um tema por mês", "Como usar em sala", "Datas que importam", "Próximos passos"]
    : ["5 erros no planejamento de 2027", "1. Deixar para fevereiro", "2. Copiar o ano passado", "3. Esquecer as datas", "Salve e compartilhe"];
  return (
    <MiniTool id={kind} t={t} cta={slides ? "Gerar apresentação" : "Gerar carrossel"}
      fields={slides
        ? [{ label: "Objetivo", value: "Apresentar o calendário 2027 à escola" }, { label: "Tom", value: "Didático", chips: ["Didático", "Direto", "Leve"] }, { label: "Quantidade de slides", value: "8", chips: ["5", "8", "12"] }]
        : [{ label: "Objetivo", value: "Mostrar os erros do planejamento" }, { label: "Tom", value: "Direto", chips: ["Didático", "Direto", "Leve"] }, { label: "Quantidade de slides", value: "5", chips: ["5", "7", "10"] }, { label: "@ do Instagram", value: "@profa.organizada" }]}
      output={
        <div className="flex h-full items-center gap-2.5 overflow-hidden">
          {items.map((s, i) => (
            <motion.div key={s} {...pop(i)} className={cn("flex shrink-0 flex-col justify-between rounded-[10px] border border-line p-2.5", slides ? "aspect-video w-[180px]" : "aspect-[4/5] w-[118px]", i === 0 ? "bg-fg text-bg" : "bg-surface")}>
              <span className={cn("font-mono text-[9px]", i === 0 ? "text-bg/70" : "text-muted")}>{i + 1}/{slides ? 8 : 5}</span>
              <p className={cn("font-display leading-tight font-bold", i === 0 ? "text-[15px]" : "text-[12px]")}>{s}</p>
              <span className={cn("block h-1 w-8 rounded-full", i === 0 ? "bg-bg/40" : "bg-fg/20")} />
            </motion.div>
          ))}
        </div>
      }
    />
  );
}

const WORDS = "Férias chegando e o calendário de 2027 ainda em branco?".split(" ");
function Videos({ t }: { t: number }) {
  const k = Math.min(WORDS.length, Math.max(0, Math.floor((t - READY) / 0.32)));
  return (
    <MiniTool id="videos" t={t} cta="Gerar vídeo · 8 créditos"
      fields={[
        { label: "Roteiro (fala)", value: "Férias chegando e o calendário de 2027 ainda em branco?" },
        { label: "Voz", value: "Feminina", chips: ["Feminina", "Masculina"] },
        { label: "Emoção", value: "Animada", chips: ["Calma", "Animada"] },
        { label: "Resolução", value: "9:16", chips: ["9:16", "16:9"] },
      ]}
      output={
        <div className="flex h-full justify-center">
          <motion.div {...pop(0)} className="relative aspect-[9/16] h-full overflow-hidden rounded-[12px] bg-fg">
            <img src={`${IMG}vida-saudavel.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80" />
            <p className="absolute inset-x-2 bottom-7 text-center text-[11px] leading-tight font-bold text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.8)]">{WORDS.slice(0, k).join(" ")}</p>
            <span className="absolute inset-x-2 bottom-3 block h-1 rounded-full bg-white/30"><span className="block h-full rounded-full bg-white" style={{ width: `${(k / WORDS.length) * 100}%` }} /></span>
          </motion.div>
        </div>
      }
    />
  );
}

function Thumbnails({ t }: { t: number }) {
  return (
    <MiniTool id="thumbnails" t={t} cta="Gerar thumbnails"
      fields={[
        { label: "Sobre o que é o vídeo?", value: "Como planejar o ano letivo de 2027" },
        { label: "Título principal", value: "2027 PRONTO" },
        { label: "Texto de destaque (opcional)", value: "EM 1 TARDE" },
        { label: "Quantidade", value: "2", chips: ["1", "2", "4"] },
      ]}
      output={
        <div className="flex h-full flex-col justify-center gap-2.5">
          {[0, 1].map((i) => (
            <motion.div key={i} {...pop(i)} className={cn("relative flex aspect-video items-center gap-2 overflow-hidden rounded-[10px] p-3", i ? "bg-surface text-fg" : "bg-fg text-bg")}>
              <div className="flex-1">
                <p className="font-display text-xl leading-none font-extrabold">2027 PRONTO</p>
                <p className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold", i ? "bg-fg text-bg" : "bg-bg text-fg")}>EM 1 TARDE</p>
              </div>
              <img src={`${IMG}${i ? "5-perguntas" : "quanto-dinheiro"}.jpg`} alt="" className="h-full w-[38%] rounded-[8px] object-cover" />
            </motion.div>
          ))}
        </div>
      }
    />
  );
}

function Paginas({ t }: { t: number }) {
  return (
    <MiniTool id="paginas" t={t} cta="Gerar página"
      fields={[
        { label: "Nome da página", value: "Calendário 2027" },
        { label: "Sobre o produto / oferta", value: "12 meses prontos, um tema por mês, R$ 27" },
        { label: "Descreva a página", value: "Página curta, direta, com garantia de 7 dias" },
      ]}
      output={
        <motion.div {...pop(0)} className="h-full overflow-hidden rounded-[10px] border border-line bg-surface">
          <motion.div className="space-y-3 p-3" animate={{ y: [0, 0, -170] }} transition={{ duration: 3.6, times: [0, 0.25, 1], ease: [0.6, 0, 0.15, 1] }}>
            <div className="rounded-[8px] bg-fg p-3 text-bg">
              <p className="font-display text-base leading-tight font-bold">Seu 2027 planejado numa tarde</p>
              <p className="mt-1 text-[10px] opacity-75">Um tema por mês, pronto para imprimir.</p>
              <span className="mt-2 inline-block rounded-full bg-bg px-3 py-1 text-[10px] font-semibold text-fg">Quero o meu</span>
            </div>
            <img src={`${IMG}protetor-solar.jpg`} alt="" className="h-24 w-full rounded-[8px] object-cover" />
            <div className="grid grid-cols-3 gap-1.5">{["12 meses", "Datas", "Murais"].map((x) => <span key={x} className="rounded-[8px] border border-line bg-bg p-2 text-center text-[10px]">{x}</span>)}</div>
            <div className="rounded-[8px] border border-line bg-bg p-2.5 text-center"><p className="text-[10px] text-muted">De R$ 47 por</p><p className="font-display text-xl font-bold">R$ 27</p><span className="mt-1 inline-block rounded-full bg-fg px-3 py-1 text-[10px] text-bg">Comprar</span></div>
            <p className="text-center text-[10px] text-muted">Garantia de 7 dias</p>
          </motion.div>
        </motion.div>
      }
    />
  );
}

const ANGLES: [string, string][] = [
  ["H1 · dor", "Férias chegando e o 2027 ainda em branco? Doze meses prontos, um tema por mês."],
  ["H2 · mecanismo", "Datas, projetos e murais de 2027 já pensados por tema do mês, num arquivo só."],
  ["H3 · preço", "Menos que um lanche para planejar o ano inteiro da sua turma."],
];
function Copies({ t }: { t: number }) {
  return (
    <MiniTool id="copies" t={t} cta="Encontrar ângulos"
      fields={[
        { label: "Produto / serviço *", value: "Calendário 2027 para professora" },
        { label: "Avatar (quem é) *", value: "Professora de educação infantil" },
        { label: "Maior dor / problema *", value: "Planejar o ano sem tempo" },
        { label: "Resultado prometido *", value: "O ano planejado numa tarde" },
      ]}
      output={
        <div className="flex h-full flex-col justify-center gap-2">
          {ANGLES.map(([tag, text], i) => (
            <motion.div key={tag} {...pop(i)} className="rounded-[10px] border border-line bg-surface px-3 py-2">
              <p className="font-mono text-[9px] text-muted">{tag}</p>
              <p className="mt-0.5 text-[11px] leading-snug">{text}</p>
            </motion.div>
          ))}
        </div>
      }
    />
  );
}

function Influencer({ t }: { t: number }) {
  return (
    <MiniTool id="influencer" t={t} cta="Gerar fotos"
      fields={[
        { label: "Nome", value: "Profa. Lia" },
        { label: "Nicho", value: "Educação infantil" },
        { label: "Idade", value: "30-40", chips: ["20-30", "30-40", "40+"] },
        { label: "Estilo da sessão", value: "Sala de aula", chips: ["Sala de aula", "Casa", "Rua"] },
      ]}
      output={
        <div className="grid h-full grid-cols-3 grid-rows-[1fr_auto] gap-2">
          {["Sala de aula", "Mesa", "Mural"].map((s, i) => (
            <motion.div key={s} {...pop(i)} className="relative overflow-hidden rounded-[10px] bg-surface-2">
              <span className="absolute inset-0" style={{ backgroundImage: i === 1 ? "repeating-linear-gradient(0deg, color-mix(in oklab, var(--fg) 10%, transparent) 0 1px, transparent 1px 12px)" : "repeating-linear-gradient(135deg, color-mix(in oklab, var(--fg) 10%, transparent) 0 2px, transparent 2px 9px)" }} />
              <span className="absolute bottom-[-10%] left-1/2 h-[42%] w-[74%] -translate-x-1/2 rounded-t-full bg-fg" />
              <span className="absolute top-[30%] left-1/2 size-[34%] -translate-x-1/2 rounded-full bg-fg" />
              <span className="absolute top-1.5 left-1.5 rounded-full bg-bg px-1.5 py-0.5 text-[9px]">{s}</span>
            </motion.div>
          ))}
          <p className="col-span-3 text-center text-[10px] text-muted">rosto usado só com consentimento</p>
        </div>
      }
    />
  );
}

function Fotos({ t }: { t: number }) {
  return (
    <MiniTool id="fotos" t={t} cta="Gerar fotos"
      fields={[
        { label: "Referência ativa", value: "Capa do calendário" },
        { label: "Formato", value: "4:5", chips: ["1:1", "4:5", "9:16"] },
        { label: "Quantidade de fotos", value: "3", chips: ["1", "3", "6"] },
      ]}
      output={
        <div className="grid h-full grid-cols-3 gap-2">
          {([["Estúdio", "bg-surface-2"], ["Mesa", "bg-fg/15"], ["Escuro", "bg-fg"]] as const).map(([s, bg], i) => (
            <motion.div key={s} {...pop(i)} className={cn("relative flex items-end justify-center overflow-hidden rounded-[10px] pb-5", bg)}>
              <span className={cn("absolute inset-x-0 bottom-0 h-1/3", i === 2 ? "bg-bg/10" : "bg-fg/10")} />
              <div className={cn("relative flex aspect-[3/4] w-[46%] flex-col justify-between rounded-[6px] p-1.5 shadow-md", i === 2 ? "bg-bg" : "bg-fg")}>
                <span className={cn("block h-1.5 w-4/5 rounded-full", i === 2 ? "bg-fg/80" : "bg-bg/80")} />
                <span className={cn("block font-display text-[9px] leading-none font-bold", i === 2 ? "text-fg" : "text-bg")}>2027</span>
              </div>
              <span className="absolute top-1.5 left-1.5 rounded-full bg-bg px-1.5 py-0.5 text-[9px]">{s}</span>
            </motion.div>
          ))}
        </div>
      }
    />
  );
}

// Editor de Vídeo: prévia com um criativo real, o texto entrando, e a linha do tempo com o cursor andando e um corte
function Editor({ t }: { t: number }) {
  const Icon = TOOL_META.editor.icon;
  const head = (t / PERIOD) * 100; // posição do cursor em %
  const cut = t > 3.6; // o trecho é dividido no meio do ciclo
  const textOn = t > 1.2;
  return (
    <div className="flex h-full flex-col bg-bg text-fg">
      <div className="flex h-10 items-center gap-2 border-b border-line px-4">
        <Icon className="size-4" />
        <span className="text-sm font-semibold">{TOOL_META.editor.menuLabel}</span>
        <span className="ml-3 rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[10px]">9:16</span>
        <span className="ml-auto rounded-full bg-fg px-3 py-1 text-[11px] font-semibold text-bg">Exportar vídeo</span>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center bg-[#0e0e0c] py-2.5">
        <div className="relative aspect-[9/16] h-full overflow-hidden rounded-[8px]">
          <img src={`${IMG}${t < 4.3 ? "vida-saudavel" : "protetor-solar"}.jpg`} alt="" className="h-full w-full object-cover" />
          {textOn && (
            <motion.span key={t < 4.3 ? "a" : "b"} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.35 }}
              className="absolute inset-x-2 top-[18%] text-center font-display text-[15px] leading-tight font-extrabold text-white [text-shadow:0_0_3px_#000,0_0_3px_#000]">
              {t < 4.3 ? "SEU 2027 PRONTO" : "TOQUE EM SAIBA MAIS"}
            </motion.span>
          )}
        </div>
      </div>
      <div className="relative space-y-1 border-t border-line px-3 py-2">
        {[
          { label: "Texto", items: [[18, 38, "SEU 2027 PRONTO"], [52, 40, "TOQUE EM SAIBA MAIS"]] },
          { label: "Vídeo", items: cut ? [[0, 49, ""], [49.5, 49.5, ""]] : [[0, 99, ""]] },
          { label: "Áudio", items: [[0, 99, "trilha.mp3"]] },
        ].map((row) => (
          <div key={row.label} className="flex h-6 items-center gap-2">
            <span className="w-9 shrink-0 text-[9px] text-muted">{row.label}</span>
            <div className="relative h-full flex-1">
              {row.items.map(([l, w, name], i) => (
                <span key={i} className={cn("absolute inset-y-0.5 truncate rounded-[5px] border px-1.5 text-[8px] leading-[18px]", row.label === "Vídeo" ? "border-fg/20 bg-fg/80" : "border-line-strong bg-surface")}
                  style={{ left: `${l}%`, width: `${w}%` }}>{name}</span>
              ))}
            </div>
          </div>
        ))}
        <span className="pointer-events-none absolute top-1 bottom-1 w-[1.5px] bg-fg" style={{ left: `calc(2.75rem + 0.75rem + (100% - 4.25rem) * ${head / 100})` }} />
        {t > 3.5 && t < 4.1 && <span className="absolute top-1 right-3 rounded-full bg-fg px-1.5 py-0.5 font-mono text-[9px] text-bg">S · dividir</span>}
      </div>
    </div>
  );
}

const REELS: Record<ToolId, (p: { t: number }) => ReactNode> = {
  criativos: Criativos, carrosseis: (p) => <Carrosseis {...p} />, videos: Videos, thumbnails: Thumbnails, paginas: Paginas,
  copies: Copies, influencer: Influencer, fotos: Fotos, slides: (p) => <Carrosseis {...p} kind="slides" />, editor: Editor,
};

function Reel({ id, name, description, reduced }: { id: ToolId; name: string; description: string; reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const t = useClock(inView && !reduced);
  const [scale, setScale] = useState(0.6);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / VW));
    ro.observe(el);
    setScale(el.clientWidth / VW);
    return () => ro.disconnect();
  }, []);
  const Draw = REELS[id];
  return (
    <article className="flex w-[84%] shrink-0 snap-center flex-col sm:w-auto">
      <div ref={ref} aria-hidden="true" inert className="relative overflow-hidden rounded-2xl border border-line bg-bg shadow-[0_20px_50px_-35px_rgba(14,14,12,0.4)]" style={{ height: VH * scale }}>
        <div className="absolute top-0 left-0 origin-top-left select-none" style={{ width: VW, height: VH, transform: `scale(${scale})` }}>
          <Draw t={t} />
        </div>
      </div>
      <h3 className="mt-4 font-display text-xl font-bold">{name}</h3>
      <p className="mt-1 text-base text-muted">{description}</p>
    </article>
  );
}

export function ToolReels({ items, reduced }: { items: { id: ToolId; name: string; description: string }[]; reduced: boolean }) {
  return (
    <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-x-6 sm:gap-y-10 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3">
      {items.map((t) => <Reel key={t.id} id={t.id} name={t.name} description={t.description} reduced={reduced} />)}
    </div>
  );
}
