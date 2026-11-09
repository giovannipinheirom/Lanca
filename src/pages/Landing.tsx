import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, Play, ShieldCheck } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { MENU_ORDER, TOOL_META } from "../lib/catalog";
import { fillVars, landingPlans, withDefaults, type LandingContent } from "../lib/landing";
import { GATE_G5, GATE_ON_EXIT, PHASES, type OfferPhase } from "../lib/offerMethod";
import { cn, embedUrl, formatMoney } from "../lib/utils";
import { useReducedMotion } from "../styles/motion";
import { Spinner } from "../components/ui";
import { BrandMark } from "../components/Logo";
import { ProductFilm } from "../components/landing/ProductFilm";
import { OfferCalculator } from "../components/landing/OfferCalculator";

// Landing de vendas (/oferta, plano seção 12.3 e 13.1). Abre sem login, sempre no tema grafite.
// O 3D (a lança que se abre nas 9 ferramentas) vem num pedaço separado e só depois da primeira pintura: o maior
// elemento da primeira tela é o título em HTML, nunca o canvas. Com "menos movimento" ou sem WebGL, fica o desenho
// estático. Os textos vêm de Administração > Landing page.
const SpearHero = lazy(() => import("../three/SpearHero"));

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

function VslPlayer({ vsl, vertical, isAdmin }: { vsl: string; vertical: boolean; isAdmin: boolean }) {
  const code = vsl.trim();
  const iframeSrc = code.startsWith("<") ? code.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1] : code ? embedUrl(code) : null;
  const box = cn("relative mx-auto w-full overflow-hidden rounded-[10px] border border-[#2a2a26] bg-black", vertical ? "aspect-[9/16] max-w-sm" : "aspect-video max-w-4xl");
  if (!code) {
    if (!isAdmin) return null;
    return (
      <div className={cn(box, "flex flex-col items-center justify-center gap-3 text-[#9b978d]")}>
        <Play className="size-8" />
        <p className="px-6 text-center text-sm">Cole o link da VSL em Administração &gt; Landing page (só o admin vê este aviso)</p>
      </div>
    );
  }
  if (iframeSrc) {
    return <div className={box}><iframe src={iframeSrc} title="Vídeo" className="absolute inset-0 h-full w-full" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen /></div>;
  }
  const doc = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}</style></head><body>${code}</body></html>`;
  return <div className={box}><iframe srcDoc={doc} title="Vídeo" sandbox="allow-scripts allow-popups allow-presentation" className="absolute inset-0 h-full w-full" allow="autoplay; fullscreen" /></div>;
}

function Cta({ c, className, variant = "solid" }: { c: LandingContent; className?: string; variant?: "solid" | "line" }) {
  const href = ctaHref(c.cta_url);
  const cls = cn(
    "press group inline-flex h-12 items-center justify-center gap-2 rounded-[4px] px-6 text-base font-medium",
    variant === "solid" ? "bg-primary text-on-primary hover:brightness-[1.06]" : "border border-[#3b3a35] text-[#f1efe9] hover:border-[#9b978d]",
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
            <rect x={40 + i * 50} y={122} width={46} height={16} fill="#2a2a26" stroke="#3b3a35" />
            <rect x={86 + i * 50} y={119} width={4} height={22} fill="var(--primary)" />
          </g>
        ))}
        <path d="M490 130 L560 112 L585 130 L560 148 Z" fill="none" stroke="#f1efe9" strokeOpacity="0.7" />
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
          <li key={p.id} data-phase={i} className="relative grid grid-cols-[28px_minmax(0,1fr)] gap-4 pb-10 last:pb-0 md:grid-cols-[28px_200px_minmax(0,1fr)_120px]">
            {i < PHASES.length - 1 && <span className={cn("absolute top-4 left-[13px] h-full w-px transition-colors duration-500", on && i < lit ? "bg-[#f1efe9]" : "bg-[#3b3a35]")} aria-hidden="true" />}
            <span key={on ? "on" : "off"} className={cn("relative mt-1 size-[14px] border", on ? "gate-lit border-primary bg-primary" : "border-[#5d5950] bg-[#0e0e0c]")} aria-hidden="true" />
            <p className="font-display text-2xl font-bold">{p.label}</p>
            <p className="col-start-2 text-base text-[#9b978d] md:col-start-auto">{p.what}</p>
            {gate && <p className="col-start-2 font-mono text-xs text-[#9b978d] md:col-start-auto md:text-right">{gate.name}</p>}
          </li>
        );
      })}
    </ol>
  );
}

export default function Landing() {
  const { branding, tools, plans, profile } = useApp();
  const [saved, setSaved] = useState<Partial<LandingContent> | null>(null);
  const isAdmin = profile?.role === "admin";
  const reduced = useReducedMotion();
  const [webgl] = useState(hasWebGL);
  const [show3d, setShow3d] = useState(false);
  const progress = useRef(0);
  const scroller = useRef<HTMLDivElement>(null);
  const heroTrack = useRef<HTMLDivElement>(null);

  useEffect(() => { backend.getLanding().then(setSaved).catch(() => setSaved({})); }, []);
  useEffect(() => { document.title = branding.app_name; }, [branding.app_name]);
  // A landing é sempre grafite, independentemente do tema escolhido no app
  useEffect(() => {
    const root = document.documentElement;
    const had = root.classList.contains("dark");
    root.classList.add("dark");
    return () => { if (!had) root.classList.remove("dark"); };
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

  // Botão e resto da página depois de X segundos de vídeo (VSL); o admin vê tudo
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (!saved) return;
    if (!c.cta_delay_seconds || c.cta_delay_seconds <= 0) { setRevealed(true); return; }
    const t = setTimeout(() => setRevealed(true), c.cta_delay_seconds * 1000);
    return () => clearTimeout(t);
  }, [saved, c.cta_delay_seconds]);
  const show = revealed || isAdmin;

  if (!saved) return <div className="flex h-screen items-center justify-center bg-[#0e0e0c]"><Spinner /></div>;

  const live = MENU_ORDER.filter((id) => tools.find((t) => t.id === id && t.enabled && !t.coming_soon));
  const names = live.map((id) => tools.find((t) => t.id === id)?.name ?? TOOL_META[id].menuLabel);
  const sellable = landingPlans(plans, c);

  return (
    <div ref={scroller} onScroll={onScroll} className="relative h-screen overflow-y-auto bg-[#0e0e0c] text-[#f1efe9]" data-scroll-root>
      <header className="sticky top-0 z-20 border-b border-[#2a2a26] bg-[#0e0e0c]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            {branding.logo_url ? <img src={branding.logo_url} alt={branding.app_name} className="h-8 w-auto" /> : <BrandMark />}
            <span className="font-display text-lg font-bold">{branding.app_name}</span>
          </div>
          <nav className="flex items-center gap-1 text-sm">
            <a href="#demo" className="hidden px-3 py-2 text-[#9b978d] hover:text-[#f1efe9] sm:block">Ver funcionando</a>
            <a href="#calculadora" className="hidden px-3 py-2 text-[#9b978d] hover:text-[#f1efe9] md:block">Calculadora</a>
            <a href="#metodo" className="hidden px-3 py-2 text-[#9b978d] hover:text-[#f1efe9] sm:block">Método</a>
            <a href="#planos" className="hidden px-3 py-2 text-[#9b978d] hover:text-[#f1efe9] sm:block">Planos</a>
            <Link to="/login" className="px-3 py-2 text-[#9b978d] hover:text-[#f1efe9]">Entrar</Link>
          </nav>
        </div>
      </header>

      {isAdmin && c.cta_delay_seconds > 0 && !revealed && (
        <p className="mx-auto max-w-3xl px-4 pt-3 text-center font-mono text-xs text-warning">Você é admin e vê tudo. Os visitantes veem o botão e o resto depois de {c.cta_delay_seconds} s.</p>
      )}

      {/* Herói: a seção fica fixa enquanto o scroll abre a lança nas 9 ferramentas */}
      <div ref={heroTrack} className={cn("relative", show3d ? "h-[220vh]" : "")}>
        <section className={cn("mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]", show3d ? "sticky top-14 min-h-[calc(100vh-3.5rem)]" : "py-16 md:py-24")}>
          <div>
            <p className="font-mono text-xs text-[#9b978d]">{c.eyebrow}</p>
            <h1 className="reveal-mask mt-4 font-display text-4xl leading-[1.05] font-bold md:text-5xl lg:text-6xl">{c.headline}</h1>
            <p className="reveal-mask-2 mt-5 max-w-xl text-lg text-[#9b978d]">{c.subheadline}</p>
            {show && <div className="mt-8 flex flex-wrap gap-3"><Cta c={c} /><a href="#metodo" className="inline-flex h-12 items-center px-4 text-sm text-[#9b978d] hover:text-[#f1efe9]">Como funciona</a></div>}
          </div>
          <div className="relative h-[300px] md:h-[460px]">
            {show3d ? (
              <Suspense fallback={<SpearStatic />}>
                <SpearHero progress={progress} names={names} accent={branding.primary_color} />
              </Suspense>
            ) : (
              <SpearStatic />
            )}
            <p className="pointer-events-none absolute right-0 bottom-0 font-mono text-xs text-[#5d5950]">{live.length} ferramentas · uma oferta</p>
          </div>
        </section>
      </div>

      {/* O sistema funcionando: vídeo feito em código com os componentes reais do app (não é MP4) */}
      <section id="demo" aria-label="O Lança funcionando" className="scroll-mt-14 border-t border-[#2a2a26]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 md:py-20">
          <p className="font-mono text-xs text-[#9b978d] uppercase">O sistema funcionando</p>
          <h2 className="mt-3 max-w-3xl font-display text-3xl font-bold md:text-4xl">Do radar à decisão, na tela de verdade</h2>
          <div className="mt-10"><ProductFilm reduced={reduced} /></div>
        </div>
      </section>

      {c.vsl || isAdmin ? (
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <VslPlayer vsl={c.vsl} vertical={c.vsl_vertical} isAdmin={isAdmin} />
        </section>
      ) : null}

      {show && (
        <>
          {/* Calculadora aberta: a promessa da headline virando número, sem cadastro */}
          <section id="calculadora" className="scroll-mt-14 border-t border-[#2a2a26]">
            <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
              <p className="font-mono text-xs text-[#9b978d] uppercase">Calculadora aberta · sem cadastro</p>
              <h2 className="mt-3 max-w-3xl font-display text-3xl font-bold md:text-5xl">Quanto você pode pagar por venda antes de perder dinheiro</h2>
              <p className="mt-4 max-w-2xl text-lg text-[#9b978d]">O ROAS do Gerenciador é bruto. Coloque o preço, o bump e a plataforma e veja o CPA que empata depois das taxas.</p>
              <div className="mt-10"><OfferCalculator ctaHref={ctaHref(c.cta_url)} ctaLabel={c.cta_label} /></div>
            </div>
          </section>

          {/* Dor: lista numerada, sem ícones decorativos */}
          <section className="border-t border-[#2a2a26]">
            <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
              <h2 className="font-display text-3xl font-bold md:text-4xl">{c.pain_title}</h2>
              <ol className="divide-y divide-[#2a2a26] border-y border-[#2a2a26]">
                {c.pains.map((p, i) => (
                  <li key={i} className="flex gap-5 py-4 text-lg">
                    <span className="font-mono text-sm text-[#5d5950] tabular">{String(i + 1).padStart(2, "0")}</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Método: o trilho com os portões (o diferencial do produto) */}
          <section id="metodo" className="scroll-mt-14 border-t border-[#2a2a26]">
            <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
              <p className="font-mono text-xs text-[#9b978d]">{c.mechanism_name}</p>
              <h2 className="mt-3 max-w-3xl font-display text-3xl font-bold md:text-5xl">{c.mechanism_title}</h2>
              <p className="mt-5 max-w-3xl text-lg text-[#9b978d]">{c.mechanism_text}</p>
              <div className="mt-14"><MethodRail /></div>
            </div>
          </section>

          {/* Três passos */}
          <section className="border-t border-[#2a2a26]">
            <div className="mx-auto grid max-w-6xl gap-px bg-[#2a2a26] md:grid-cols-3">
              {c.steps.map((s, i) => (
                <div key={i} className="bg-[#0e0e0c] px-6 py-12">
                  <p className="font-mono text-sm text-primary-ink tabular">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="mt-3 font-display text-2xl font-bold">{s.title}</h3>
                  <p className="mt-2 text-base text-[#9b978d]">{s.text}</p>
                </div>
              ))}
            </div>
          </section>

          {c.show_tools && (
            <section className="border-t border-[#2a2a26]">
              <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
                <h2 className="font-display text-3xl font-bold md:text-4xl">As {live.length} ferramentas, já com o DNA da oferta</h2>
                <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-[10px] border border-[#2a2a26] bg-[#2a2a26] sm:grid-cols-3">
                  {live.map((id) => {
                    const t = tools.find((x) => x.id === id)!;
                    const Icon = TOOL_META[id].icon;
                    return (
                      <div key={id} className="bg-[#0e0e0c] p-5">
                        <Icon className="size-6" />
                        <p className="mt-4 font-display text-lg font-bold">{t.name}</p>
                        <p className="mt-1 text-sm text-[#9b978d]">{t.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {sellable.length > 0 && (
            <section id="planos" className="scroll-mt-14 border-t border-[#2a2a26]">
              <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
                <h2 className="font-display text-3xl font-bold md:text-4xl">Planos</h2>
                <p className="mt-3 text-[#9b978d]">Mensal no cartão. Recargas de créditos e o plano anual também no Pix.</p>
                <div className={cn("mt-10 grid gap-px overflow-hidden rounded-[10px] border border-[#2a2a26] bg-[#2a2a26] md:grid-cols-2", sellable.length > 2 && "lg:grid-cols-3")}>
                  {sellable.map((p) => {
                    const n = live.filter((id) => p.tools.includes(id)).length;
                    return (
                      <div key={p.id} className={cn("relative flex flex-col bg-[#0e0e0c] p-6", p.radar && "bg-[#151513]")}>
                        {p.radar && <span className="absolute inset-x-0 top-0 h-[2px] bg-primary" />}
                        <p className="font-display text-xl font-bold">{p.name}</p>
                        <p className="mt-2 font-mono text-3xl tabular">{formatMoney(p.price_cents)}<span className="text-base text-[#9b978d]">/mês</span></p>
                        <ul className="mt-5 flex-1 space-y-2 text-sm">
                          <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> {n >= live.length ? `As ${live.length} ferramentas` : `${n} ferramentas`}</li>
                          {!p.byok && p.monthly_credits > 0 && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> {p.monthly_credits} créditos por mês</li>}
                          {(p.tools as string[]).includes("analise") && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Fluxo da oferta com análise e modelagem</li>}
                          {(p.tools as string[]).includes("consultor") && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Consultor e aprendizados</li>}
                          {p.radar && <li className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> Radar de ofertas inteiro, 2x por semana</li>}
                        </ul>
                        <Link to="/login" className={cn("press mt-6 inline-flex h-11 items-center justify-center rounded-[4px] text-sm font-medium", p.radar ? "bg-primary text-on-primary" : "border border-[#3b3a35] hover:border-[#9b978d]")}>
                          Assinar o {p.name}
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          <section className="border-t border-[#2a2a26]">
            <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
              <h2 className="max-w-3xl font-display text-4xl font-bold md:text-6xl">{c.final_title}</h2>
              <div className="mt-8 flex flex-wrap items-center gap-6">
                <Cta c={c} />
                <p className="flex max-w-md items-start gap-2 text-sm text-[#9b978d]"><ShieldCheck className="mt-0.5 size-4 shrink-0" /> {c.guarantee}</p>
              </div>
            </div>
          </section>
        </>
      )}

      <footer className="border-t border-[#2a2a26]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-[#9b978d] sm:px-6">
          <p className="font-mono text-xs">© {new Date().getFullYear()} {branding.app_name}</p>
          <nav className="flex gap-5">
            <Link to="/termos" className="hover:text-[#f1efe9]">Termos de Uso</Link>
            <Link to="/privacidade" className="hover:text-[#f1efe9]">Privacidade</Link>
            {branding.support_url && <a href={branding.support_url} target="_blank" rel="noreferrer" className="hover:text-[#f1efe9]">Suporte</a>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
