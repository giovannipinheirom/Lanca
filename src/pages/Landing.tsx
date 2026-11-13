import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, ShieldCheck } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { MENU_ORDER, TOOL_META } from "../lib/catalog";
import { fillVars, withDefaults, type LandingContent } from "../lib/landing";
import { GATE_G5, GATE_ON_EXIT, PHASES, type OfferPhase } from "../lib/offerMethod";
import { computeMetrics } from "../lib/economics";
import { PLAN_RADAR, PRICING } from "../lib/pricing";
import { cn, formatMoney } from "../lib/utils";
import { useReducedMotion } from "../styles/motion";
import { Badge, Spinner } from "../components/ui";
import { BrandMark } from "../components/Logo";
import { Reveal } from "../components/landing/Reveal";
import { CreativeMarquee } from "../components/landing/CreativeMarquee";
import { HeroRadar } from "../components/landing/HeroRadar";
import { RadarBoard } from "../components/RadarBoard";
import { EXAMPLE_ROWS, MINED, OFFERS, PARAMS, SERIES } from "../components/landing/radarSample";
import { COPYWRITERS } from "../tools/copies/options";
import { pixel } from "../lib/track";

// Landing de resposta direta (/oferta), briefing de 12/11/2026 (§7): página longa com UM preço, o do Lança Radar.
// O Pro não aparece aqui (só no upsell). Visual no padrão Apple: barra fina translúcida, títulos grandes,
// seções alternando branco e cinza, um só azul para as ações. Sempre no tema claro. Textos editáveis em
// Administração > Landing page; o resto vem dos componentes reais do app.
const ProductFilm = lazy(() => import("../components/landing/ProductFilm").then((m) => ({ default: m.ProductFilm })));

const NO_PERIOD = new Map();
const brl = (cents: number) => `R$ ${(cents / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;

// Para onde vão os botões: o link do admin, o checkout do Lança Radar ou o cadastro com o plano escolhido.
// Leva junto os parâmetros do anúncio (utm_*, fbclid...).
function checkoutHref(url: string | null | undefined) {
  if (!url) return `/login?plano=${PLAN_RADAR}`;
  try {
    const u = new URL(url);
    new URLSearchParams(window.location.search).forEach((v, k) => { if (!u.searchParams.has(k)) u.searchParams.set(k, v); });
    return u.toString();
  } catch {
    return url;
  }
}

function Buy({ href, label, className, small }: { href: string; label: string; className?: string; small?: boolean }) {
  const cls = cn(
    "press inline-flex items-center justify-center rounded-full bg-primary text-on-primary hover:brightness-110",
    small ? "h-7 px-3 text-xs" : "h-12 px-7 text-base",
    className,
  );
  const onClick = () => pixel("InitiateCheckout", { content_name: label, value: PRICING.radar.monthly_cents / 100, currency: "BRL" });
  return href.startsWith("/") ? <Link to={href} className={cls} onClick={onClick}>{label}</Link> : <a href={href} className={cls} onClick={onClick}>{label}</a>;
}

// Cabeçalho de seção: sobretítulo, título grande e uma frase, tudo centrado
function Head({ eyebrow, title, text, id }: { eyebrow?: string; title: ReactNode; text?: ReactNode; id?: string }) {
  return (
    <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
      {eyebrow && <p className="text-lg font-semibold text-muted md:text-xl">{eyebrow}</p>}
      <h2 id={id} className={cn("font-display text-4xl font-bold text-balance md:text-5xl lg:text-6xl", eyebrow && "mt-2")}>{title}</h2>
      {text && <p className="mx-auto mt-5 max-w-2xl text-lg text-pretty text-muted md:text-xl">{text}</p>}
    </div>
  );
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

// Decisão com dados: os mesmos números do cálculo do app, num exemplo (avisado)
function DecisionCard() {
  const m = useMemo(() => computeMetrics(EXAMPLE_ROWS, PARAMS), []);
  const tiles: [string, string][] = [
    ["Gasto", formatMoney(Math.round((m.gasto ?? 0) * 100))],
    ["Vendas", String(m.vendas ?? 0)],
    ["CPA", formatMoney(Math.round((m.cpa ?? 0) * 100))],
    ["ROAS", (m.roas ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })],
    ["CPA de empate", formatMoney(Math.round((m.cpa_equilibrio ?? 0) * 100))],
  ];
  return (
    <div className="mx-auto max-w-5xl rounded-[28px] bg-surface p-6 md:p-10">
      <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-5">
        {tiles.map(([k, v]) => (
          <div key={k}><p className="text-sm text-muted">{k}</p><p className="mt-1 font-mono text-2xl tabular md:text-3xl">{v}</p></div>
        ))}
      </div>
      <div className="mt-8 border-t border-line pt-6">
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted">Consultor</span><Badge tone="brand">continuar</Badge></div>
        <p className="mt-3 text-lg">O CPA está abaixo do de empate: sobra margem por venda. Manter o orçamento e subir dois conceitos novos do anúncio que mais vende.</p>
        <p className="mt-3 text-sm text-muted">Por que não escalar ainda: o melhor anúncio tem 19 vendas; o critério é chegar a 50 antes de concluir.</p>
      </div>
      <p className="mt-6 text-xs text-muted">Exemplo com números ilustrativos. No app, eles vêm dos seus CSVs.</p>
    </div>
  );
}

const FAQ: [string, string][] = [
  ["De onde vêm os dados do radar?", "Da Biblioteca de Anúncios do Meta. Toda segunda e quinta as ofertas low ticket com anúncios ativos são mineradas e entram no radar com o link de cada uma e o motivo de estar ali. A contagem é um mínimo (só o que a Biblioteca mostra): é sinal de escala, não prova de venda."],
  ["Serve para quem está começando?", "Sim. Você não começa do zero: escolhe uma oferta que já está rodando, entende por que ela sobe, e as fases da oferta dizem o próximo passo, da análise da referência à decisão de continuar, matar ou escalar."],
  ["O que acontece depois do uso grátis de cada ferramenta?", "O resultado fica na sua Biblioteca e a ferramenta ganha um cadeado. Para usar de novo, você libera no Pro (as ferramentas sem cadeado, com 300 créditos por mês) ou compra um pacote de 20 créditos. O radar, o método e a decisão continuam no seu plano."],
  ["Como cancelo?", "Em Configurações › Plano › Cancelar assinatura. São dois cliques, sem e-mail nem WhatsApp, e o acesso continua até o fim do período que você já pagou."],
  ["Funciona com Kiwify, Hotmart e Cakto?", "Sim. O app não depende da plataforma em que você vende: os números entram pelos CSVs do Gerenciador de Anúncios e da Utmify, e criativos, copies e páginas saem em arquivo comum para usar onde quiser."],
  ["Preciso da Utmify?", "Não. Com o CSV do Gerenciador de Anúncios o app já calcula gasto, CPA e ROAS. Com o da Utmify, as vendas e o lucro por anúncio ficam mais precisos."],
];

export default function Landing() {
  const { branding, plans } = useApp();
  const [saved, setSaved] = useState<Partial<LandingContent> | null>(null);
  const reduced = useReducedMotion();
  const [sticky, setSticky] = useState(false);
  const radarRef = useRef<HTMLElement>(null);

  useEffect(() => { pixel("ViewContent", { content_name: "landing", value: PRICING.radar.monthly_cents / 100, currency: "BRL" }); }, []);
  useEffect(() => { backend.getLanding().then(setSaved).catch(() => setSaved({})); }, []);
  useEffect(() => { document.title = branding.app_name; }, [branding.app_name]);
  // A landing é sempre clara, independentemente do tema escolhido no app
  useEffect(() => {
    const root = document.documentElement;
    const had = root.classList.contains("dark");
    root.classList.remove("dark");
    return () => { if (had) root.classList.add("dark"); };
  }, []);
  // Botão fixo no rodapé do celular a partir da seção do radar
  useEffect(() => {
    const el = radarRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSticky(e.isIntersecting || e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [saved]);

  const radar = plans.find((p) => p.id === PLAN_RADAR && p.active);
  const monthly = radar?.price_cents ?? PRICING.radar.monthly_cents;
  const annual = radar?.annual_price_cents ?? PRICING.radar.annual_cents;
  const planName = radar?.name ?? PRICING.radar.name;

  const c = useMemo(() => {
    const base = withDefaults(saved);
    const vars = { app: branding.app_name, mecanismo: base.mechanism_name, plano: planName, preco: brl(monthly) };
    return {
      ...base,
      headline: fillVars(base.headline, vars),
      subheadline: fillVars(base.subheadline, vars),
      cta_label: fillVars(base.cta_label, vars),
      mechanism_text: fillVars(base.mechanism_text, vars),
      mechanism_title: fillVars(base.mechanism_title, vars),
      final_title: fillVars(base.final_title, vars),
    };
  }, [saved, branding.app_name, planName, monthly]);

  if (!saved) return <div className="flex h-screen items-center justify-center bg-bg"><Spinner /></div>;

  // Botões: o link do admin, se houver; senão o checkout próprio (/assinar, com trial e bump). Com VITE_CHECKOUT=link
  // (atalho Kiwify/Cakto do briefing), vai direto ao link de compra do plano.
  const href = c.cta_url ? checkoutHref(c.cta_url)
    : import.meta.env.VITE_CHECKOUT === "link" ? checkoutHref(radar?.checkout_url)
      : `/assinar${typeof window !== "undefined" ? window.location.search : ""}`;
  const savings = monthly * 12 - annual;
  const trust = `${PRICING.radar.trial_days} dias grátis · Cancela em 1 clique · Garantia de ${PRICING.guarantee_days} dias`;
  const sections = [["#radar", "Radar"], ["#metodo", "Fases"], ["#decisao", "Decisão"], ["#bonus", "Ferramentas"], ["#preco", "Preço"], ["#perguntas", "Dúvidas"]];
  const tools = MENU_ORDER.filter((id) => id !== "editor");

  return (
    <div className="relative h-screen overflow-x-hidden overflow-y-auto bg-surface text-fg" data-scroll-root>
      {/* Barra fina e translúcida: marca, seções em texto pequeno e o botão azul */}
      <header className="glass hairline-b sticky top-0 z-20">
        <div className="mx-auto flex h-12 max-w-[1024px] items-center gap-6 px-4 sm:px-6">
          <a href="#" className="flex items-center gap-2">
            {branding.logo_url ? <img src={branding.logo_url} alt={branding.app_name} className="h-6 w-auto" /> : <BrandMark className="size-6" />}
            <span className="font-display text-xl font-bold">{branding.app_name}</span>
          </a>
          <nav aria-label="Seções" className="ml-auto hidden items-center gap-7 text-xs text-fg/80 md:flex">
            {sections.map(([h, label]) => <a key={h} href={h} className="transition-colors hover:text-fg">{label}</a>)}
          </nav>
          <div className="ml-auto flex items-center gap-4 md:ml-0">
            <Link to="/login" className="text-xs text-fg/80 hover:text-fg">Entrar</Link>
            <Buy href={href} label={`${brl(monthly)}/mês`} small />
          </div>
        </div>
      </header>

      {/* 1. Herói: a promessa de decisão, o preço e o gráfico do radar lendo leitura a leitura */}
      <section className="px-5 pt-14 pb-16 text-center sm:px-6 md:pt-20 md:pb-24">
        <p className="reveal-mask text-base font-semibold text-muted md:text-lg">{c.eyebrow}</p>
        <h1 className="reveal-mask mx-auto mt-3 max-w-5xl font-display text-5xl font-bold text-balance md:text-6xl lg:text-7xl">{c.headline}</h1>
        <p className="reveal-mask-2 mx-auto mt-5 max-w-3xl text-xl text-pretty text-muted md:text-2xl">{c.subheadline}</p>
        <div className="reveal-mask-2 mt-8 flex flex-col items-center gap-3">
          <Buy href={href} label={c.cta_label} />
          <p className="text-sm text-muted">{trust}</p>
        </div>
        <div className="mx-auto mt-12 max-w-4xl md:mt-16"><HeroRadar reduced={reduced} /></div>
      </section>

      {/* 2. A dor */}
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

      {/* 3. Radar: o porquê de cada oferta, com dados reais de uma mineração (anunciantes ocultos) */}
      <section id="radar" ref={radarRef} className="scroll-mt-12">
        <Reveal className="py-20 md:py-28">
          <Head eyebrow="A oferta que mais ganhou anúncios esta semana" title="Veja quem está subindo, leitura a leitura." text="Cada oferta vem com o porquê: só o que foi medido, com etiqueta de fato, hipótese ou alerta. Um clique em Começar esta oferta e ela entra no seu trilho." />
          <div className="mx-auto mt-12 max-w-6xl px-4 sm:px-6">
            <div className="rounded-[28px] bg-bg p-4 md:p-6">
              <RadarBoard offers={OFFERS.slice(0, 4)} series={SERIES} period={NO_PERIOD} chartKeys={[]} showChartToggle={false} highlight={null} basing={null}
                onToggle={() => {}} onFocus={() => {}} revealActions openWhy={OFFERS[0].offer_key} blurAdvertiser
                onBase={() => { pixel("InitiateCheckout", { content_name: "radar-começar-oferta" }); window.location.assign(href); }} />
            </div>
            <p className="mt-3 text-center text-xs text-muted">Ofertas reais da mineração de {new Date(`${MINED}T12:00:00`).toLocaleDateString("pt-BR")}; anunciantes ocultos.</p>
          </div>
        </Reveal>
      </section>

      {/* 4. As fases da oferta: o que fazer depois de escolher. O nome do método fica dentro do app; aqui o
          mecanismo é o sinal de escala, mostrado no gráfico (ajuste de 13/11/2026) */}
      <section id="metodo" className="scroll-mt-12 bg-bg">
        <Reveal className="py-20 md:py-28">
          <Head title={c.mechanism_title} text={c.mechanism_text} />
          <div className="mx-auto mt-12 max-w-5xl px-5 sm:px-6 md:mt-16"><MethodRail /></div>
        </Reveal>
      </section>

      {/* 5. Decisão com dados */}
      <section id="decisao" className="scroll-mt-12">
        <Reveal className="py-20 md:py-28">
          <Head title="Decida com os seus números." text="Suba os CSVs do Gerenciador e da Utmify. O app calcula CPA, ROAS e lucro, e diz: continuar, matar ou escalar, com motivo." />
          <div className="mt-12 px-4 sm:px-6"><div className="mx-auto max-w-5xl rounded-[28px] bg-bg p-2 md:p-3"><DecisionCard /></div></div>
        </Reveal>
      </section>

      {/* 6. Bônus: as 10 ferramentas, 1 uso grátis de cada */}
      <section id="bonus" className="scroll-mt-12 bg-bg">
        <Reveal className="py-20 md:py-28">
          <Head title="E mais: prove as ferramentas de IA na sua oferta." text="Cada ferramenta tem 1 uso grátis, já com o DNA da oferta. Gostou de uma? Ela fica ilimitada no Pro." />
          <ul className="mx-auto mt-12 grid max-w-6xl grid-cols-2 gap-3 px-4 sm:px-6 md:grid-cols-3 lg:grid-cols-5">
            {tools.map((id) => {
              const Icon = TOOL_META[id].icon;
              return (
                <li key={id} className="rounded-[18px] bg-surface p-4">
                  <Icon className="size-6" />
                  <p className="mt-3 font-medium">{TOOL_META[id].menuLabel}</p>
                  <p className="mt-2 flex flex-wrap gap-1.5 text-xs"><span className="rounded-full bg-primary/12 px-2 py-0.5 text-primary-ink">1 grátis</span><span className="rounded-full bg-fill px-2 py-0.5 text-muted">ilimitado no Pro</span></p>
                </li>
              );
            })}
            <li className="rounded-[18px] bg-surface p-4">
              <Check className="size-6 text-primary-ink" />
              <p className="mt-3 font-medium">Editor de Vídeo</p>
              <p className="mt-2 text-xs text-muted">Liberado no plano, sem gastar crédito</p>
            </li>
          </ul>
          <p className="mx-auto mt-8 max-w-3xl px-5 text-center text-base text-muted">
            O Robô de Copy escreve no estilo de {COPYWRITERS.slice(0, 7).map((w) => w.name).join(", ")} e da escola brasileira de lançamento, na sua voz e sem frase pronta.
          </p>
        </Reveal>
      </section>

      {/* 7. Prova: o fluxo inteiro na tela e criativos que saíram daqui */}
      <section aria-labelledby="prova" className="scroll-mt-12">
        <Reveal className="py-20 md:py-28">
          <Head id="prova" title="Do radar à decisão, na tela de verdade." />
          <div className="mx-auto mt-12 max-w-6xl px-4 sm:px-6 md:mt-16">
            <Suspense fallback={<div className="flex h-80 items-center justify-center"><Spinner /></div>}>
              <ProductFilm reduced={reduced} />
            </Suspense>
          </div>
        </Reveal>
        <div className="pb-20 md:pb-28">
          <p className="mb-6 text-center font-display text-2xl font-bold">Criativos que saíram daqui</p>
          <CreativeMarquee reduced={reduced} />
        </div>
      </section>

      {/* 8. A oferta: um preço só */}
      <section id="preco" className="scroll-mt-12 bg-bg">
        <Reveal className="py-20 md:py-28">
          <Head title={`${planName}.`} text="Tudo o que você precisa para escolher a oferta certa e decidir com dados." />
          <div className="mx-auto mt-12 max-w-xl px-4 sm:px-6">
            <div className="rounded-[28px] bg-surface p-8 shadow-[inset_0_0_0_2px_var(--primary)] md:p-10">
              <ul className="space-y-3 text-base">
                {[
                  "Radar de ofertas, atualizado toda segunda e quinta, com o porquê de cada uma",
                  "As fases de cada oferta, com o que falta para a próxima",
                  "Decisão com seus CSVs: CPA, ROAS, lucro e o que fazer",
                  "1 uso grátis de cada ferramenta de IA, e o Editor de Vídeo liberado",
                  "Exportação em CSV e .zip: tudo é seu",
                ].map((t) => <li key={t} className="flex gap-3"><Check className="mt-1 size-4 shrink-0 text-primary-ink" />{t}</li>)}
              </ul>
              <p className="mt-8 font-display text-5xl font-bold tabular">{brl(monthly)}<span className="text-lg font-normal text-muted">/mês</span></p>
              {annual > 0 && savings > 0 && <p className="mt-2 text-base text-muted">ou {brl(annual)} por ano, economia de {brl(savings)}</p>}
              <Buy href={href} label={c.cta_label} className="mt-8 w-full" />
              <p className="mt-3 text-center text-sm text-muted">{trust}</p>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 9. Garantia */}
      <section>
        <Reveal className="py-16 md:py-20">
          <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-5 text-center">
            <ShieldCheck className="size-10 text-primary-ink" />
            <p className="font-display text-3xl font-bold">{PRICING.guarantee_days} dias incondicionais.</p>
            <p className="text-lg text-muted">Cancela em 1 clique dentro do app, sem e-mail nem WhatsApp. Se não gostar nos primeiros {PRICING.guarantee_days} dias, devolvemos 100% do valor.</p>
          </div>
        </Reveal>
      </section>

      {/* 10. Perguntas */}
      <section id="perguntas" className="scroll-mt-12 bg-bg">
        <Reveal className="py-20 md:py-28">
          <Head title="Perguntas frequentes." />
          <div className="mx-auto mt-12 max-w-3xl divide-y divide-line px-4 sm:px-6">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {q}
                  <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-base text-muted">{a}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </section>

      {/* 11. Chamada final */}
      <section>
        <Reveal className="py-24 md:py-32">
          <Head title={c.final_title} />
          <div className="mt-9 flex flex-col items-center gap-3 px-5">
            <Buy href={href} label={c.cta_label} />
            <p className="text-sm text-muted">{trust}</p>
          </div>
        </Reveal>
      </section>

      <footer className={cn("bg-bg", sticky && "pb-20 md:pb-0")}>
        <div className="mx-auto flex max-w-[1024px] flex-wrap items-center justify-between gap-4 border-t border-line-strong px-4 py-5 text-xs text-muted sm:px-6">
          <p>Copyright © {new Date().getFullYear()} {branding.app_name}. Todos os direitos reservados.</p>
          <nav className="flex divide-x divide-line-strong">
            <Link to="/termos" className="px-3 first:pl-0 hover:text-fg hover:underline">Termos de Uso</Link>
            <Link to="/privacidade" className="px-3 hover:text-fg hover:underline">Privacidade</Link>
            {branding.support_url && <a href={branding.support_url} target="_blank" rel="noreferrer" className="px-3 hover:text-fg hover:underline">Suporte</a>}
          </nav>
        </div>
      </footer>

      {/* Celular: botão fixo no rodapé a partir da seção do radar */}
      <div className={cn("glass-bar fixed inset-x-0 bottom-0 z-30 border-t border-line p-3 transition-transform duration-300 md:hidden", sticky ? "translate-y-0" : "translate-y-full")} aria-hidden={!sticky}>
        <Buy href={href} label={`${planName} — ${brl(monthly)}/mês`} className="w-full" />
      </div>
    </div>
  );
}
