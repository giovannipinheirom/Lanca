import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, LogIn, ShieldCheck } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { MENU_ORDER, TOOL_META } from "../lib/catalog";
import { fillVars, landingPlans, withDefaults, type LandingContent } from "../lib/landing";
import { GATE_G5, GATE_ON_EXIT, PHASES, type OfferPhase } from "../lib/offerMethod";
import { cn, formatMoney } from "../lib/utils";
import { useReducedMotion } from "../styles/motion";
import { Spinner } from "../components/ui";
import { BrandMark } from "../components/Logo";
import { ProductFilm } from "../components/landing/ProductFilm";
import { ToolReels } from "../components/landing/ToolReels";
import { Reveal } from "../components/landing/Reveal";
import { CreativeMarquee } from "../components/landing/CreativeMarquee";
import { FeatureDuo } from "../components/landing/FeatureDuo";

// Landing de vendas (/oferta, plano seção 12.3 e 13.1). Abre sem login, sempre no tema claro (papel), escolha do Giovanni em 09/11/2026.
// O 3D (a lança que se abre nas 9 ferramentas) vem num pedaço separado e só depois da primeira pintura: o maior
// elemento da primeira tela é o título em HTML, nunca o canvas. Com "menos movimento" ou sem WebGL, fica o desenho
// estático. Os textos vêm de Administração > Landing page.
const SpearHero = lazy(() => import("../three/SpearHero"));

// A landing é preto e branco, com botões arredondados (pedido do Giovanni, 09/11/2026): o destaque vira a cor do
// texto e os botões viram pílulas (classe rounded-full aqui; no vídeo, --radius-control). Vale só aqui; dentro do app seguem a marca e os raios do tema.
const MONO_ROUND = {
  "--primary": "var(--fg)", "--primary-ink": "var(--fg)", "--on-primary": "var(--bg)",
  "--color-primary": "var(--fg)", "--color-primary-ink": "var(--fg)", "--color-on-primary": "var(--bg)", "--color-accent": "var(--fg)",
  "--radius-panel": "16px",
} as CSSProperties;

// Link do botão: leva junto os parâmetros do anúncio (utm_*, src, sck, fbclid...) para o checkout
function ctaHref(url: string) {
  if (!url) return "/login";
  try {
    const u = new URL(url);
    new URLSearchParams(window.location.search).forEach((v, k) => { if (!u.searchParams.has(k)) u.searchParams.set(k, v); });
    return u.toString();
  } catch {
    return url;
  }
}

function Cta({ c, className, variant = "solid" }: { c: LandingContent; className?: string; variant?: "solid" | "line" }) {
  const href = ctaHref(c.cta_url);
  const cls = cn(
    "press group inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-medium",
    variant === "solid" ? "bg-primary text-on-primary hover:brightness-[1.06]" : "border border-line-strong text-fg hover:border-muted",
    className,
  );
  const inner = <>{c.cta_label} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" /></>;
  return href.startsWith("/") ? <Link to={href} className={cls}>{inner}</Link> : <a href={href} className={cls}>{inner}</a>;
}

// Desenho estático da lança: primeira pintura, "menos movimento" e aparelhos sem WebGL
function SpearStatic() {
  return (
    <svg viewBox="0 0 600 260" className="h-full w-full" aria-hidden="true">
      <g transform="rotate(-12 300 130)">
        {Array.from({ length: 9 }, (_, i) => (
          <g key={i}>
            <rect x={40 + i * 50} y={122} width={46} height={16} fill="var(--line)" stroke="var(--line-strong)" />
            <rect x={86 + i * 50} y={119} width={4} height={22} fill="var(--primary)" />
          </g>
        ))}
        <path d="M490 130 L560 112 L585 130 L560 148 Z" fill="none" stroke="var(--fg)" strokeOpacity="0.7" />
      </g>
    </svg>
  );
}

function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

// O trilho do método acende fase por fase conforme a seção passa pela tela
function MethodRail() {
  const ref = useRef<HTMLOListElement>(null);
  const [lit, setLit] = useState(-1);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced) { setLit(PHASES.length - 1); return; }
    const items = [...el.querySelectorAll("[data-phase]")];
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setLit((l) => Math.max(l, Number((e.target as HTMLElement).dataset.phase))); });
    }, { rootMargin: "0px 0px -35% 0px" });
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, [reduced]);
  return (
    <ol ref={ref} className="relative">
      {PHASES.map((p, i) => {
        const gate = i === PHASES.length - 1 ? GATE_G5 : GATE_ON_EXIT[p.id as OfferPhase];
        const on = i <= lit;
        return (
          <li key={p.id} data-phase={i} className="relative grid grid-cols-[28px_minmax(0,1fr)] gap-x-4 gap-y-1 pb-7 last:pb-0 md:grid-cols-[28px_200px_minmax(0,1fr)_120px] md:gap-4 md:pb-10">
            {i < PHASES.length - 1 && <span className={cn("absolute top-4 left-[13px] h-full w-px transition-colors duration-500", on && i < lit ? "bg-fg" : "bg-line-strong")} aria-hidden="true" />}
            <span key={on ? "on" : "off"} className={cn("relative mt-1 size-[14px] border", on ? "gate-lit border-primary bg-primary" : "border-muted bg-bg")} aria-hidden="true" />
            <p className="font-display text-xl font-bold md:text-2xl">{p.label}</p>
            <p className="col-start-2 text-base text-muted md:col-start-auto">{p.what}</p>
            {gate && <p className="col-start-2 font-mono text-xs text-muted md:col-start-auto md:text-right">{gate.name}</p>}
          </li>
        );
      })}
    </ol>
  );
}

export default function Landing() {
  const { branding, tools, plans } = useApp();
  const [saved, setSaved] = useState<Partial<LandingContent> | null>(null);
  const reduced = useReducedMotion();
  const [webgl] = useState(hasWebGL);
  const [show3d, setShow3d] = useState(false);
  const progress = useRef(0);
  const scroller = useRef<HTMLDivElement>(null);
  const heroTrack = useRef<HTMLDivElement>(null);

  useEffect(() => { backend.getLanding().then(setSaved).catch(() => setSaved({})); }, []);
  useEffect(() => { document.title = branding.app_name; }, [branding.app_name]);
  // A landing é sempre clara, independentemente do tema escolhido no app
  useEffect(() => {
    const root = document.documentElement;
    const had = root.classList.contains("dark");
    root.classList.remove("dark");
    return () => { if (had) root.classList.add("dark"); };
  }, []);
  // O 3D entra depois da primeira pintura (o título é o maior elemento da tela, não o canvas)
  useEffect(() => {
    if (reduced || !webgl) return;
    const id = window.setTimeout(() => setShow3d(true), 400);
    return () => window.clearTimeout(id);
  }, [reduced, webgl]);

  // Progresso da vista explodida: 0 no topo, 1 quando a seção fixa do herói termina
  function onScroll() {
    const t = heroTrack.current;
    const s = scroller.current;
    if (!t || !s) return;
    const max = t.offsetHeight - s.clientHeight;
    progress.current = Math.min(1, Math.max(0, s.scrollTop / Math.max(1, max)));
  }

  const c = useMemo(() => {
    const base = withDefaults(saved);
    const vars = { app: branding.app_name, mecanismo: base.mechanism_name };
    return {
      ...base,
      headline: fillVars(base.headline, vars),
      subheadline: fillVars(base.subheadline, vars),
      mechanism_text: fillVars(base.mechanism_text, vars),
      mechanism_title: fillVars(base.mechanism_title, vars),
      final_title: fillVars(base.final_title, vars),
    };
  }, [saved, branding.app_name]);

  // Sem VSL na landing (pedido de 09/11/2026), o botão e o resto da página aparecem sempre
  const show = true;

  if (!saved) return <div className="flex h-screen items-center justify-center bg-bg"><Spinner /></div>;

  const live = MENU_ORDER.filter((id) => tools.find((t) => t.id === id && t.enabled && !t.coming_soon));
  const names = live.map((id) => tools.find((t) => t.id === id)?.name ?? TOOL_META[id].menuLabel);
  const sellable = landingPlans(plans, c);

  return (
    <div ref={scroller} onScroll={onScroll} className="relative h-screen overflow-y-auto bg-bg text-fg" style={MONO_ROUND} data-scroll-root>
      {/* Topo no estilo da referência (09/11/2026): marca à esquerda, menu numa pílula flutuante no centro, entrar e
          botão em pílula à direita. No celular, o menu do meio some. */}
      <header className="sticky top-0 z-20 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto grid h-16 max-w-7xl grid-cols-[1fr_auto] items-center gap-3 px-4 sm:h-20 sm:gap-4 sm:px-6 lg:grid-cols-[1fr_auto_1fr]">
          <a href="#" className="flex items-center gap-2.5 justify-self-start">
            {branding.logo_url ? <img src={branding.logo_url} alt={branding.app_name} className="h-9 w-auto" /> : <span className="overflow-hidden rounded-xl"><BrandMark /></span>}
            <span className="font-display text-xl font-bold">{branding.app_name}</span>
          </a>
          <nav aria-label="Seções" className="hidden items-center gap-1 rounded-full bg-surface px-2 py-1.5 text-[15px] shadow-[0_8px_30px_-12px_rgba(14,14,12,0.25)] ring-1 ring-line lg:flex">
            {[["#demo", "Ver funcionando"], ["#criativos", "Criativos"], ["#ferramentas", "Ferramentas"], ["#planos", "Planos"], ["#metodo", "Método"]].map(([href, label]) => (
              <a key={href} href={href} className="rounded-full px-4 py-2 text-fg/80 transition-colors hover:bg-surface-2 hover:text-fg">{label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2 justify-self-end sm:gap-3">
            <Link to="/login" className="inline-flex items-center gap-2 rounded-full px-2 py-2 text-[15px] text-fg/80 hover:text-fg">
              <span className="inline-flex size-8 items-center justify-center rounded-full bg-surface ring-1 ring-line"><LogIn className="size-4" /></span>
              <span className="hidden sm:inline">Entrar</span>
            </Link>
            <a href={ctaHref(c.cta_url)} className="press inline-flex h-10 items-center rounded-full bg-fg px-4 text-sm font-semibold text-bg shadow-[0_10px_24px_-10px_rgba(14,14,12,0.55)] hover:brightness-110 sm:h-11 sm:px-6 sm:text-[15px]">{c.cta_label}</a>
          </div>
        </div>
      </header>

      {/* Herói: a seção fica fixa enquanto o scroll abre a lança nas 9 ferramentas */}
      <div ref={heroTrack} className={cn("relative", show3d ? "h-[220vh]" : "")}>
        {/* Vertical (referência: hero da Notion, 09/11/2026): só o título centrado, os botões e a lança bem grande embaixo */}
        <section className={cn("mx-auto flex max-w-7xl flex-col items-center px-5 pt-10 text-center sm:px-6 sm:pt-14 md:pt-20", show3d && "sticky top-20 min-h-[calc(100vh-5rem)]")}>
          <h1 className="reveal-mask max-w-5xl font-display text-[2.6rem] leading-[1.02] font-bold tracking-[-0.03em] text-balance md:text-6xl lg:text-[4.6rem]">{c.headline}</h1>
          {show && (
            <div className="mt-7 flex w-full flex-col items-stretch gap-3 sm:mt-8 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-center">
              <Cta c={c} />
              <a href="#demo" className="press inline-flex h-12 items-center justify-center rounded-full bg-surface-2 px-6 text-base font-medium text-fg hover:bg-line">Ver funcionando</a>
            </div>
          )}
          <div className="relative mt-2 h-[260px] w-full sm:-mt-4 sm:h-[420px] md:h-[520px] lg:h-[600px]">
            {show3d ? (
              <Suspense fallback={<SpearStatic />}>
                <SpearHero progress={progress} names={names} />
              </Suspense>
            ) : (
              <SpearStatic />
            )}
            <p className="pointer-events-none absolute right-0 bottom-2 left-0 text-center font-mono text-xs text-muted">{live.length} ferramentas · uma oferta</p>
          </div>
        </section>
      </div>

      {/* O sistema funcionando: vídeo feito em código com os componentes reais do app (não é MP4) */}
      <section id="demo" aria-label="O Lança funcionando" className="scroll-mt-20 border-t border-line">
        <Reveal className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 md:py-20">
          <p className="font-mono text-xs text-muted uppercase">O sistema funcionando</p>
          <h2 className="mt-3 max-w-3xl font-display text-3xl font-bold md:text-4xl">Do radar à decisão, na tela de verdade</h2>
          <div className="mt-10"><ProductFilm reduced={reduced} /></div>
        </Reveal>
      </section>

      {show && (
        <>
          {/* Dois blocos lado a lado: Criativos e Páginas, com peças reais da plataforma */}
          <section className="border-t border-line">
            <Reveal className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
              <h2 className="max-w-3xl font-display text-[2.1rem] leading-tight font-bold sm:text-4xl md:text-6xl">Do criativo à página, sem sair do {branding.app_name}.</h2>
              <div className="mt-12"><FeatureDuo reduced={reduced} appName={branding.app_name} /></div>
            </Reveal>
          </section>

          {/* Criativos de verdade, gerados na plataforma, num carrossel infinito */}
          <section id="criativos" className="scroll-mt-20 border-t border-line">
            <Reveal className="py-14 sm:py-20">
              <div className="mx-auto max-w-6xl px-4 sm:px-6">
                <p className="font-mono text-xs text-muted uppercase">Feitos na plataforma</p>
                <h2 className="mt-3 max-w-3xl font-display text-[1.9rem] leading-tight font-bold sm:text-3xl md:text-5xl">Criativos que saíram daqui</h2>
                <p className="mt-4 max-w-2xl text-lg text-muted">Peças geradas nas ferramentas do {branding.app_name}, prontas para anunciar.</p>
              </div>
              <div className="mt-12"><CreativeMarquee reduced={reduced} /></div>
            </Reveal>
          </section>

          {c.show_tools && (
            <section id="ferramentas" className="scroll-mt-20 border-t border-line">
              <Reveal className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
                <p className="font-mono text-xs text-muted uppercase">Ferramentas de IA</p>
                <h2 className="mt-3 max-w-3xl font-display text-[1.9rem] leading-tight font-bold sm:text-3xl md:text-5xl">As {live.length} ferramentas, já com o DNA da oferta</h2>
                <p className="mt-4 max-w-2xl text-lg text-muted">Cada uma começa sabendo o avatar, a dor e o mecanismo da oferta, e cada peça sai ligada a uma hipótese para testar.</p>
                <div className="mt-12">
                  <ToolReels reduced={reduced} items={live.map((id) => { const t = tools.find((x) => x.id === id)!; return { id, name: t.name, description: t.description }; })} />
                </div>
              </Reveal>
            </section>
          )}

          {/* Três passos */}
          <section className="border-t border-line">
            <div className="mx-auto grid max-w-6xl gap-px bg-line md:grid-cols-3">
              {c.steps.map((s, i) => (
                <Reveal key={i} delay={i * 0.12} className="bg-bg px-6 py-12">
                  <p className="font-mono text-sm text-primary-ink tabular">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="mt-3 font-display text-2xl font-bold">{s.title}</h3>
                  <p className="mt-2 text-base text-muted">{s.text}</p>
                </Reveal>
              ))}
            </div>
          </section>

          {sellable.length > 0 && (
            <section id="planos" className="scroll-mt-20 border-t border-line">
              <Reveal className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
                <h2 className="font-display text-3xl font-bold md:text-4xl">Planos</h2>
                <p className="mt-3 text-muted">Mensal no cartão. Recargas de créditos e o plano anual também no Pix.</p>
                <div className={cn("mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-2", sellable.length > 2 && "lg:grid-cols-3")}>
                  {sellable.map((p) => {
                    const n = live.filter((id) => p.tools.includes(id)).length;
                    return (
                      <div key={p.id} className={cn("relative flex flex-col bg-bg p-6", p.radar && "bg-surface")}>
                        {p.radar && <span className="absolute inset-x-0 top-0 h-[2px] bg-primary" />}
                        <p className="font-display text-xl font-bold">{p.name}</p>
                        <p className="mt-2 font-mono text-3xl tabular">{formatMoney(p.price_cents)}<span className="text-base text-muted">/mês</span></p>
                        <ul className="mt-5 flex-1 space-y-2 text-sm">
                          <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> {n >= live.length ? `As ${live.length} ferramentas` : `${n} ferramentas`}</li>
                          {!p.byok && p.monthly_credits > 0 && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> {p.monthly_credits} créditos por mês</li>}
                          {(p.tools as string[]).includes("analise") && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Fluxo da oferta com análise e modelagem</li>}
                          {(p.tools as string[]).includes("consultor") && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Consultor e aprendizados</li>}
                          {p.radar && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Radar de ofertas inteiro, 2x por semana</li>}
                        </ul>
                        <Link to="/login" className={cn("press mt-6 inline-flex h-11 items-center justify-center rounded-full text-sm font-medium", p.radar ? "bg-primary text-on-primary" : "border border-line-strong hover:border-muted")}>
                          Assinar o {p.name}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </Reveal>
            </section>
          )}

          {/* Dor e método ficam no fim (pedido de 09/11/2026): antes vêm o produto funcionando, os criativos e as ferramentas */}
          <section className="border-t border-line">
            <Reveal className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <h2 className="font-display text-3xl font-bold md:text-4xl">{c.pain_title}</h2>
              <ol className="divide-y divide-line border-y border-line">
                {c.pains.map((p, i) => (
                  <li key={i} className="flex gap-5 py-4 text-lg">
                    <span className="font-mono text-sm text-muted tabular">{String(i + 1).padStart(2, "0")}</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </section>

          {/* Método: o trilho com os portões (o diferencial do produto) */}
          <section id="metodo" className="scroll-mt-20 border-t border-line">
            <Reveal className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
              <p className="font-mono text-xs text-muted">{c.mechanism_name}</p>
              <h2 className="mt-3 max-w-3xl font-display text-[1.9rem] leading-tight font-bold sm:text-3xl md:text-5xl">{c.mechanism_title}</h2>
              <p className="mt-5 max-w-3xl text-lg text-muted">{c.mechanism_text}</p>
              <div className="mt-10 md:mt-14"><MethodRail /></div>
            </Reveal>
          </section>

          <section className="border-t border-line">
            <Reveal className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
              <h2 className="max-w-3xl font-display text-[2.1rem] leading-tight font-bold sm:text-4xl md:text-6xl">{c.final_title}</h2>
              <div className="mt-8 flex flex-wrap items-center gap-6">
                <Cta c={c} />
                <p className="flex max-w-md items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0" /> {c.guarantee}</p>
              </div>
            </Reveal>
          </section>
        </>
      )}

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted sm:px-6">
          <p className="font-mono text-xs">© {new Date().getFullYear()} {branding.app_name}</p>
          <nav className="flex gap-5">
            <Link to="/termos" className="hover:text-fg">Termos de Uso</Link>
            <Link to="/privacidade" className="hover:text-fg">Privacidade</Link>
            {branding.support_url && <a href={branding.support_url} target="_blank" rel="noreferrer" className="hover:text-fg">Suporte</a>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
