import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, Download, Minus, PenLine, Puzzle, ShieldCheck } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { MENU_ORDER } from "../lib/catalog";
import { creditExamplesText, creditNote, fillVars, landingPlans, withDefaults, type LandingContent } from "../lib/landing";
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
import { pixel } from "../lib/track";

// Landing de vendas (/oferta), no formato de uma página de produto da Apple: barra fina translúcida, títulos
// grandes e centrados, seções que alternam branco e cinza claro, blocos de 28 px e um só azul para as ações.
// Abre sem login, sempre no tema claro (escolha do Giovanni em 09/11/2026).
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

function Cta({ c, className }: { c: LandingContent; className?: string }) {
  const href = ctaHref(c.cta_url);
  const cls = cn("press inline-flex h-12 items-center justify-center rounded-full bg-primary px-7 text-base text-on-primary hover:brightness-110", className);
  const onClick = () => pixel("InitiateCheckout", { content_name: c.cta_label });
  return href.startsWith("/") ? <Link to={href} className={cls} onClick={onClick}>{c.cta_label}</Link> : <a href={href} className={cls} onClick={onClick}>{c.cta_label}</a>;
}

// Link de texto azul com a seta, o segundo nível de ação
function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} className={cn("group inline-flex items-center gap-0.5 text-lg text-primary-ink hover:underline", className)}>
      {children} <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

// Cabeçalho de seção: sobretítulo, título grande e uma frase, tudo centrado
function Head({ eyebrow, title, text }: { eyebrow?: string; title: ReactNode; text?: ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
      {eyebrow && <p className="text-lg font-semibold text-muted md:text-xl">{eyebrow}</p>}
      <h2 className={cn("font-display text-4xl font-bold text-balance md:text-5xl lg:text-6xl", eyebrow && "mt-2")}>{title}</h2>
      {text && <p className="mx-auto mt-5 max-w-2xl text-lg text-pretty text-muted md:text-xl">{text}</p>}
    </div>
  );
}

// Desenho estático da lança: primeira pintura, "menos movimento" e aparelhos sem WebGL
function SpearStatic() {
  return (
    <svg viewBox="0 0 600 260" className="h-full w-full" aria-hidden="true">
      <g transform="rotate(-12 300 130)">
        {Array.from({ length: 9 }, (_, i) => (
          <g key={i}>
            <rect x={40 + i * 50} y={122} width={46} height={16} rx={3} fill="var(--fill)" stroke="var(--line)" />
            <rect x={86 + i * 50} y={119} width={4} height={22} rx={2} fill="var(--line-strong)" />
          </g>
        ))}
        <path d="M490 130 L560 112 L585 130 L560 148 Z" fill="none" stroke="var(--line-strong)" />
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
          <li key={p.id} data-phase={i} className="relative grid grid-cols-[28px_minmax(0,1fr)] gap-x-4 gap-y-1 pb-7 last:pb-0 md:grid-cols-[28px_220px_minmax(0,1fr)_130px] md:gap-4 md:pb-10">
            {i < PHASES.length - 1 && <span className={cn("absolute top-5 left-[7px] h-full w-0.5 rounded-full transition-colors duration-500", on && i < lit ? "bg-primary" : "bg-line-strong")} aria-hidden="true" />}
            <span key={on ? "on" : "off"} className={cn("relative mt-1.5 size-4 rounded-full border-2", on ? "gate-lit border-primary bg-primary" : "border-line-strong bg-surface")} aria-hidden="true" />
            <p className="font-display text-xl font-bold md:text-2xl">{p.label}</p>
            <p className="col-start-2 text-base text-muted md:col-start-auto">{p.what}</p>
            {gate && <p className="col-start-2 text-sm text-muted md:col-start-auto md:text-right">{gate.name}</p>}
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
  useEffect(() => { pixel("ViewContent", { content_name: "landing" }); }, []);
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

  // Progresso do arremesso: 0 no topo, 1 quando a seção fixa do herói termina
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
  const sellable = landingPlans(plans, c);
  // Explica o que é crédito com o custo real das ferramentas (estudo de caso de 11/11/2026)
  const pricingNote = ["Assinatura mensal no cartão.", creditNote(tools), "Recargas e plano anual também no Pix."].filter(Boolean).join(" ");

  const sections = [["#demo", "Visão geral"], ["#criativos", "Criativos"], ["#ferramentas", "Ferramentas"], ["#planos", "Planos"], ["#metodo", "Método"]];

  return (
    <div ref={scroller} onScroll={onScroll} className="relative h-screen overflow-x-hidden overflow-y-auto bg-surface text-fg" data-scroll-root>
      {/* Barra fina e translúcida, como a navegação de uma página de produto: marca, seções em texto pequeno e o botão azul */}
      <header className="glass hairline-b sticky top-0 z-20">
        <div className="mx-auto flex h-12 max-w-[1024px] items-center gap-6 px-4 sm:px-6">
          <a href="#" className="flex items-center gap-2">
            {branding.logo_url ? <img src={branding.logo_url} alt={branding.app_name} className="h-6 w-auto" /> : <BrandMark className="size-6" />}
            <span className="font-display text-xl font-bold">{branding.app_name}</span>
          </a>
          <nav aria-label="Seções" className="ml-auto hidden items-center gap-7 text-xs text-fg/80 md:flex">
            {sections.map(([href, label]) => (
              <a key={href} href={href} className="transition-colors hover:text-fg">{label}</a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 md:ml-0">
            <Link to="/login" className="text-xs text-fg/80 hover:text-fg">Entrar</Link>
            <a href={ctaHref(c.cta_url)} className="press inline-flex h-7 items-center rounded-full bg-primary px-3 text-xs text-on-primary hover:brightness-110">{c.cta_label}</a>
          </div>
        </div>
      </header>

      {/* Herói: a lança fica numa camada atrás do título e do subtítulo. A seção fica fixa enquanto o scroll
          a lança para fora da tela; o texto continua no lugar, por cima. */}
      <div ref={heroTrack} className={cn("relative", show3d ? "h-[190vh]" : "")}>
        <section className={cn("relative isolate flex min-h-[calc(100svh-3rem)] flex-col items-center justify-center overflow-hidden px-5 py-16 text-center sm:px-6", show3d && "sticky top-12")}>
          {/* O canvas ocupa a tela inteira: lançada, ela sai pela borda da tela, não pela borda do bloco */}
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            {show3d ? (
              <Suspense fallback={<SpearStatic />}>
                <SpearHero progress={progress} />
              </Suspense>
            ) : (
              <SpearStatic />
            )}
          </div>
          {/* Véu da cor do fundo atrás do texto: a lança passa por baixo sem tirar a leitura do título */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_44%_32%_at_50%_50%,color-mix(in_srgb,var(--surface)_82%,transparent)_35%,transparent_100%)] max-sm:bg-[radial-gradient(ellipse_80%_30%_at_50%_50%,color-mix(in_srgb,var(--surface)_72%,transparent)_40%,transparent_100%)]" />
          <h1 className="reveal-mask max-w-5xl font-display text-5xl font-bold text-balance md:text-6xl lg:text-7xl">{c.headline}</h1>
          {c.subheadline && <p className="reveal-mask-2 mt-5 max-w-3xl text-xl text-pretty text-muted md:text-2xl">{c.subheadline}</p>}
          {show && (
            <div className="reveal-mask-2 mt-8 flex flex-col items-center gap-4 sm:flex-row sm:gap-7">
              <Cta c={c} />
              <TextLink href="#demo">Ver funcionando</TextLink>
            </div>
          )}
        </section>
      </div>

      {/* O sistema funcionando: vídeo feito em código com os componentes reais do app (não é MP4) */}
      <section id="demo" aria-label={`O ${branding.app_name} funcionando`} className="scroll-mt-12 bg-bg">
        <Reveal className="py-20 md:py-28">
          <Head eyebrow="Visão geral" title="Do radar à decisão, na tela de verdade." />
          <div className="mx-auto mt-12 max-w-6xl px-4 sm:px-6 md:mt-16"><ProductFilm reduced={reduced} /></div>
        </Reveal>
        {/* Estudo de caso de 11/11/2026: o medo é ficar preso e receber texto genérico. Três garantias, com o que existe. */}
        <Reveal className="pb-20 md:pb-28">
          <Head title={<span id="sem-prender">Encaixa no que você já usa.</span>} text="O que sai do app é seu, em arquivo comum, e você usa só a parte que quiser." />
          <ul className="mx-auto mt-12 grid max-w-6xl gap-4 px-4 sm:px-6 md:mt-14 md:grid-cols-3">
            {[
              { icon: Download, title: "Tudo sai em arquivo comum", text: "Criativos em PNG, vídeo em MP4, página em HTML, radar em planilha e a copy já nos campos do Gerenciador do Meta. A oferta inteira baixa num .zip." },
              { icon: Puzzle, title: "Use só a parte que quiser", text: "Só o radar, só as ferramentas ou o fluxo inteiro. Nada obriga a trocar o Canva, o CapCut ou o seu checkout." },
              { icon: PenLine, title: "Sem cara de IA", text: "Cole seus textos em Sua voz e a IA escreve do seu jeito. Frase pronta é marcada antes de publicar, e prova que não existe fica [INSERIR ...]." },
            ].map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-[28px] bg-surface p-8">
                <Icon className="size-6 text-primary-ink" />
                <p className="mt-5 font-display text-xl font-bold">{title}</p>
                <p className="mt-2 text-base text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      {show && (
        <>
          {/* Blocos lado a lado: Criativos e Páginas, Edição de vídeo embaixo, com peças reais da plataforma */}
          <section>
            <Reveal className="py-20 md:py-28">
              <Head title={<>Do criativo ao vídeo e à página, sem sair do {branding.app_name}.</>} />
              <div className="mx-auto mt-12 max-w-6xl px-4 sm:px-6 md:mt-16"><FeatureDuo reduced={reduced} appName={branding.app_name} /></div>
            </Reveal>
          </section>

          {/* Criativos de verdade, gerados na plataforma, num carrossel infinito */}
          <section id="criativos" className="scroll-mt-12 bg-bg">
            <Reveal className="py-20 md:py-28">
              <Head eyebrow="Feitos na plataforma" title="Criativos que saíram daqui." text={<>Peças geradas nas ferramentas do {branding.app_name}, prontas para anunciar.</>} />
              <div className="mt-12 md:mt-16"><CreativeMarquee reduced={reduced} /></div>
            </Reveal>
          </section>

          {c.show_tools && (
            <section id="ferramentas" className="scroll-mt-12">
              <Reveal className="py-20 md:py-28">
                <Head
                  eyebrow="Ferramentas de IA"
                  title={<>As {live.length} ferramentas, já com o DNA da oferta.</>}
                  text="Cada uma começa sabendo o avatar, a dor e o mecanismo da oferta, e cada peça sai ligada a uma hipótese para testar."
                />
                <div className="mx-auto mt-12 max-w-6xl px-4 sm:px-6 md:mt-16">
                  <ToolReels reduced={reduced} items={live.map((id) => { const t = tools.find((x) => x.id === id)!; return { id, name: t.name, description: t.description }; })} />
                </div>
              </Reveal>
            </section>
          )}

          {/* Três passos, em blocos */}
          <section className="bg-bg">
            <div className="mx-auto grid max-w-6xl gap-4 px-4 py-20 sm:px-6 md:grid-cols-3 md:py-28">
              {c.steps.map((s, i) => (
                <Reveal key={i} delay={i * 0.12} className="rounded-[28px] bg-surface p-8 md:p-10">
                  <p className="font-display text-5xl font-bold text-primary-ink tabular">{i + 1}</p>
                  <h3 className="mt-6 font-display text-2xl font-bold md:text-3xl">{s.title}</h3>
                  <p className="mt-3 text-base text-muted">{s.text}</p>
                </Reveal>
              ))}
            </div>
          </section>

          {sellable.length > 0 && (
            <section id="planos" className="scroll-mt-12">
              <Reveal className="py-20 md:py-28">
                <Head title="Escolha o seu plano." text={pricingNote} />
                <div className={cn("mx-auto mt-12 grid max-w-6xl gap-4 px-4 sm:px-6 md:mt-16 md:grid-cols-2", sellable.length > 2 && "lg:grid-cols-3")}>
                  {sellable.map((p) => {
                    const n = live.filter((id) => p.tools.includes(id)).length;
                    // Destaque: o plano marcado como destaque no admin (ou, sem nenhum, o mais caro mostrado)
                    const star = sellable.some((x) => x.highlight) ? p.highlight : p === sellable[sellable.length - 1];
                    return (
                      <div key={p.id} className={cn("relative flex flex-col rounded-[28px] bg-bg p-8", star && "shadow-[inset_0_0_0_2px_var(--primary)]")}>
                        {star && <span className="mb-4 self-start rounded-full bg-primary/12 px-2.5 py-0.5 text-xs font-medium text-primary-ink">Recomendado</span>}
                        <p className="font-display text-2xl font-bold">{p.name}</p>
                        <p className="mt-3 font-display text-4xl font-bold tabular">{formatMoney(p.price_cents)}<span className="text-base font-normal text-muted"> /mês</span></p>
                        <ul className="mt-6 flex-1 space-y-3 border-t border-line-strong pt-6 text-sm">
                          <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-primary-ink" /> {n >= live.length ? `As ${live.length} ferramentas` : `${n} ferramentas`}</li>
                          {!p.byok && p.monthly_credits > 0 && (
                            <li className="flex gap-2.5">
                              <Check className="mt-0.5 size-4 shrink-0 text-primary-ink" />
                              <span>
                                {p.monthly_credits} créditos por mês
                                {/* Créditos traduzidos em entregas, pelo custo real de cada ferramenta */}
                                {creditExamplesText(p.monthly_credits, tools) && <span className="block text-muted">{creditExamplesText(p.monthly_credits, tools)}</span>}
                              </span>
                            </li>
                          )}
                          {(p.tools as string[]).includes("analise") && <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-primary-ink" /> Fluxo da oferta com análise e modelagem</li>}
                          {(p.tools as string[]).includes("consultor") && <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-primary-ink" /> Consultor e aprendizados</li>}
                          {p.radar ? (
                            <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-primary-ink" /> Radar de ofertas inteiro, 2x por semana</li>
                          ) : (
                            // O que o plano não tem fica escrito, para ninguém comprar no escuro
                            <li className="flex gap-2.5 text-muted"><Minus className="mt-0.5 size-4 shrink-0" /> Sem o radar de ofertas</li>
                          )}
                        </ul>
                        <Link to="/login" className={cn("press mt-8 inline-flex h-11 items-center justify-center rounded-full text-base", star ? "bg-primary text-on-primary hover:brightness-110" : "text-primary-ink shadow-[inset_0_0_0_1px_var(--primary)] hover:bg-primary hover:text-on-primary")}>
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
          <section className="bg-bg">
            <Reveal className="py-20 md:py-28">
              <Head title={c.pain_title} />
              <ol className="mx-auto mt-12 grid max-w-6xl gap-4 px-4 sm:px-6 md:grid-cols-2">
                {c.pains.map((p, i) => (
                  <li key={i} className="flex gap-5 rounded-[28px] bg-surface p-7 text-lg">
                    <span className="font-display text-2xl font-bold text-muted tabular">{i + 1}</span>
                    <span>{p}</span>
                  </li>
                ))}
              </ol>
            </Reveal>
          </section>

          {/* Método: o trilho com os portões (o diferencial do produto) */}
          <section id="metodo" className="scroll-mt-12">
            <Reveal className="py-20 md:py-28">
              <Head eyebrow={c.mechanism_name} title={c.mechanism_title} text={c.mechanism_text} />
              <div className="mx-auto mt-12 max-w-5xl px-5 sm:px-6 md:mt-16"><MethodRail /></div>
            </Reveal>
          </section>

          <section className="bg-bg">
            <Reveal className="py-24 md:py-32">
              <Head title={c.final_title} />
              <div className="mt-9 flex flex-col items-center gap-5 px-5">
                <Cta c={c} />
                <p className="flex max-w-md items-start gap-2 text-left text-sm text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0" /> {c.guarantee}</p>
              </div>
            </Reveal>
          </section>
        </>
      )}

      <footer className="bg-bg">
        <div className="mx-auto flex max-w-[1024px] flex-wrap items-center justify-between gap-4 border-t border-line-strong px-4 py-5 text-xs text-muted sm:px-6">
          <p>Copyright © {new Date().getFullYear()} {branding.app_name}. Todos os direitos reservados.</p>
          <nav className="flex divide-x divide-line-strong">
            <Link to="/termos" className="px-3 first:pl-0 hover:text-fg hover:underline">Termos de Uso</Link>
            <Link to="/privacidade" className="px-3 hover:text-fg hover:underline">Privacidade</Link>
            {branding.support_url && <a href={branding.support_url} target="_blank" rel="noreferrer" className="px-3 hover:text-fg hover:underline">Suporte</a>}
          </nav>
        </div>
      </footer>
    </div>
  );
}
