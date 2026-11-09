import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useAnimationFrame, useInView } from "motion/react";
import { Pause, Play } from "lucide-react";
import { RadarBoard } from "../RadarBoard";
import { PhaseRail } from "../offers/PhaseRail";
import { BrandMark } from "../Logo";
import { Badge, Button } from "../ui";
import { computeMetrics, type MetricRow } from "../../lib/economics";
import { calcOffer, PLATFORMS } from "../../lib/landingCalc";
import type { RadarOffer, RadarSeries } from "../../lib/radar";
import type { OfferPhase } from "../../lib/offerMethod";
import { cn } from "../../lib/utils";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import { DUR, EASE } from "../../styles/motion";

// "Vídeo" da landing feito em código, não em MP4: a tela do Lança montada com os componentes reais do app
// (painel do radar, trilho de fases, Button, PageHeader) e o mesmo cálculo de economia, animados numa linha do
// tempo com o Motion. Pausa fora da tela e na aba escondida; com "menos movimento" não toca sozinho.
// O radar usa as ofertas reais da mineração de 08/11/2026; a oferta modelada e as vendas são de exemplo (avisado).

const W = 1280;
const H = 760;

const SCENES = [
  { id: "radar", dur: 6.5, title: "Radar", caption: "O radar mostra o que está escalando na Biblioteca de Anúncios. Dados reais da mineração de 08/11." },
  { id: "dossie", dur: 5.5, title: "Modelagem", caption: "Um clique em Modelar e a oferta nasce com o DNA da referência, no trilho das fases e portões." },
  { id: "economia", dur: 5, title: "Economia", caption: "Antes do primeiro real no anúncio: o CPA máximo que ainda paga a conta." },
  { id: "criacao", dur: 7, title: "Ferramentas", caption: "As 9 ferramentas de IA já recebem o DNA da oferta: cada peça nasce ligada a uma hipótese para testar." },
  { id: "decisao", dur: 6, title: "Decisão", caption: "Com as vendas na mesa, o consultor decide continuar, matar ou escalar, e diz por que não escalar ainda." },
] as const;
type SceneId = (typeof SCENES)[number]["id"];
const TOTAL = SCENES.reduce((s, x) => s + x.dur, 0);

function sceneAt(t: number) {
  let acc = 0;
  for (let i = 0; i < SCENES.length; i++) {
    if (t < acc + SCENES[i].dur) return { i, p: (t - acc) / SCENES[i].dur, start: acc };
    acc += SCENES[i].dur;
  }
  return { i: SCENES.length - 1, p: 1, start: acc - SCENES[SCENES.length - 1].dur };
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
const seg = (p: number, a: number, b: number) => ease((p - a) / (b - a));
const typed = (text: string, p: number, a: number, b: number) => text.slice(0, Math.round(text.length * clamp01((p - a) / (b - a))));
const brl = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));

// ---------- Dados ----------

const LIB = "https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&search_type=page&media_type=all&view_all_page_id=";
const MINED = "2026-11-08";
const RAW: [string, string, string, string, number, number, number | null, number][] = [
  ["Kit 50 calendários 2027 para professora", "Atividades infantil", "265589206630616", "Educação infantil", 100, 13, 7.9, 36],
  ["Torta gelada sem forno", "Patricia Lima", "707762255758440", "Receitas", 59, 11, null, 33],
  ["Kit lembrancinhas de Natal", "Alice Silva", "721294894397121", "Artesanato", 34, 22, 10, 27],
  ["Bíblia prática (estudo)", "Wade Corbin", "1247018405169693", "Cristão", 32, 19, null, 6],
  ["Receitas Saudáveis 2026 (glicose)", "Receitas Saudáveis 2026", "1102437612961321", "Receitas / saúde", 27, 15, 10, 59],
  ["História / romance (não identificado)", "Morgan Erickson", "1272205325986701", "Não identificado", 23, 14, null, 8],
];
const OFFERS: RadarOffer[] = RAW.map(([oferta, anunciante, page_id, nicho, ativos, novos, preco, idade]) => ({
  offer_key: `${page_id}:${oferta.toLowerCase()}`, oferta, anunciante, page_id, nicho, link_ad_library: LIB + page_id,
  ultima_data: MINED, anuncios_ativos: ativos, familias_vivas: null, variantes_14d: novos, idade_dias: idade, preco,
  anterior_data: null, anterior_ativos: null, variacao: null, variacao_pct: null, primeira_data: MINED, nova: false, sumiu: false,
}));
const SERIES: RadarSeries = { dates: [MINED], lines: OFFERS.map((o) => ({ key: o.offer_key, oferta: o.oferta, anunciante: o.anunciante, points: [o.anuncios_ativos] })) };
const NO_PERIOD = new Map();

// Exemplo (não é venda real): 31 vendas, R$ 601,40 de gasto, bump de R$ 17 aceito por parte dos compradores
const EXAMPLE_ROWS: MetricRow[] = [
  { fonte: "gerenciador", data: "2026-11-12", anuncio: "H1 · sem tempo", gasto: 361.4, impressoes: 41200, cliques: 980, checkouts: 52, vendas: 19, receita: 577.6 },
  { fonte: "gerenciador", data: "2026-11-12", anuncio: "H2 · tema do mês", gasto: 240, impressoes: 30100, cliques: 610, checkouts: 29, vendas: 12, receita: 364.8 },
];
const PARAMS = { preco: 27, bump: 17, taxa_pct: PLATFORMS[0].pct, taxa_fixa: PLATFORMS[0].fixa };

// ---------- Cenas ----------

// Cabeçalho das telas do app, sem a animação de entrada (no vídeo quem anima é a linha do tempo)
function Head({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <p className="mb-2 font-mono text-xs tracking-wide text-muted uppercase">{eyebrow}</p>
      <h1 className="font-display text-4xl font-bold">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-base text-muted">{subtitle}</p>}
    </div>
  );
}

function RadarScene({ p }: { p: number }) {
  const focus = p > 0.5 ? OFFERS[0].offer_key : null;
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Radar de ofertas" title="O que está escalando" subtitle="Ofertas low ticket com anúncios ativos na Biblioteca de Anúncios do Meta." />
      <dl className="mb-5 flex border-y border-line font-mono text-sm">
        {[["Ofertas", "6"], ["Minerações", "1"], ["Variação", "na 2ª mineração"], ["Próxima leitura", "Seg., 09/11"]].map(([k, v], i) => (
          <div key={k} className={cn("py-2.5 pr-6", i > 0 && "border-l border-line pl-6")}>
            <dt className="text-xs tracking-wide text-muted uppercase">{k}</dt>
            <dd className="mt-0.5 tabular">{v}</dd>
          </div>
        ))}
      </dl>
      <RadarBoard
        offers={OFFERS}
        series={SERIES}
        period={NO_PERIOD}
        chartKeys={focus ? [focus] : []}
        showChartToggle={false}
        highlight={focus}
        basing={p > 0.86 ? OFFERS[0].offer_key : null}
        onToggle={() => {}}
        onFocus={() => {}}
        onBase={() => {}}
        revealActions
      />
    </div>
  );
}

const DNA: [string, string][] = [
  ["Referência", "Kit 50 calendários 2027 · Atividades infantil · 100 anúncios ativos em 08/11"],
  ["Avatar", "Professora de educação infantil que planeja o ano nas férias"],
  ["Dor", "Montar o calendário do ano letivo sem tempo"],
  ["Mecanismo", "Calendário pronto por tema do mês, para imprimir"],
  ["Promessa", "O ano de 2027 planejado numa tarde"],
  ["Upsell", "[INSERIR upsell]"],
];

function DossieScene({ p }: { p: number }) {
  const fase: OfferPhase = p < 0.55 ? "analise" : "modelagem";
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Oferta · modelada do radar" title="Calendário 2027 da professora" />
      <div className="mb-8 max-w-3xl pt-4"><PhaseRail fase={fase} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)_260px] gap-8">
        <dl className="border-t border-line">
          {DNA.map(([k, v], i) => {
            const a = 0.08 + i * 0.13;
            const text = typed(v, p, a, a + 0.14);
            return (
              <div key={k} className="grid grid-cols-[140px_minmax(0,1fr)] gap-4 border-b border-line py-3">
                <dt className="font-mono text-xs tracking-wide text-muted uppercase">{k}</dt>
                <dd className={cn("min-h-6 text-base", v.startsWith("[INSERIR") ? "font-mono text-sm text-warning" : "text-fg")}>
                  {text}{text.length > 0 && text.length < v.length && <span className="ml-px inline-block h-4 w-[2px] translate-y-0.5 bg-primary" />}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className="space-y-3 text-sm">
          <p className="font-mono text-xs tracking-wide text-muted uppercase">Portão G1 · Evidência</p>
          {["Anúncios ativos de forma contínua", "Variações novas nos últimos 14 dias", "Funil aberto: página, preço, bump", "Fatos separados de hipóteses"].map((t, i) => {
            const on = p > 0.18 + i * 0.09;
            return (
              <p key={t} className={cn("flex gap-2.5 transition-colors", on ? "text-fg" : "text-muted")}>
                <span className="font-mono">{on ? "[x]" : "[ ]"}</span>{t}
              </p>
            );
          })}
          <AnimatePresence>
            {p > 0.55 && (
              <motion.p
                initial={{ opacity: 0, scale: 1.25, rotate: -8 }}
                animate={{ opacity: 1, scale: 1, rotate: -4 }}
                transition={{ duration: DUR.ceremony, ease: EASE.out }}
                className="mt-4 inline-block border-2 border-primary px-2 py-1 font-mono text-sm text-primary-ink"
              >
                G1 aprovado · 09/11
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

function EconomiaScene({ p }: { p: number }) {
  const r = calcOffer({ preco: 27, bump: 17, bumpTake: 0.2, upsell: 0, upsellTake: 0, pct: PLATFORMS[0].pct, fixa: PLATFORMS[0].fixa, imposto: 0 });
  const k = seg(p, 0.15, 0.6);
  const rows: [string, string][] = [
    ["Preço", brl(27)],
    ["Order bump · 20% levam", brl(17)],
    ["Plataforma", `Hotmart · 9,9% + ${brl(2.49)}`],
  ];
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Calendário 2027 da professora · Economia" title="Quanto você pode pagar por venda" />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-10">
        <dl className="border-t border-line">
          {rows.map(([a, b], i) => (
            <div key={a} className="flex justify-between border-b border-line py-3" style={{ opacity: seg(p, i * 0.06, i * 0.06 + 0.15) }}>
              <dt className="text-muted">{a}</dt><dd className="font-mono tabular">{b}</dd>
            </div>
          ))}
        </dl>
        <div>
          <p className="font-mono text-xs tracking-wide text-muted uppercase">CPA máximo · o empate</p>
          <p className="mt-2 font-mono text-7xl tabular">{brl((r.cpaMaximo ?? 0) * k)}</p>
          <div className="mt-6 grid grid-cols-3 gap-px border-y border-line bg-line">
            {[["ROAS de empate", ((r.roasEmpate ?? 0) * k).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })], ["Só com o produto", brl((r.cpaFrente ?? 0) * k)], ["Taxas por comprador", brl(r.custos * k)]].map(([a, b]) => (
              <div key={a} className="bg-bg py-3 pr-3"><p className="font-mono text-xs tracking-wide text-muted uppercase">{a}</p><p className="mt-1 font-mono text-xl tabular">{b}</p></div>
            ))}
          </div>
          <p className="mt-5 text-base text-muted" style={{ opacity: seg(p, 0.6, 0.75) }}>
            O bump soma <span className="font-mono text-primary-ink">{brl((r.cpaMaximo ?? 0) - (r.cpaFrente ?? 0))}</span> ao que cada venda pode custar. Acima de {brl(r.cpaMaximo)}, cada venda dá prejuízo.
          </p>
        </div>
      </div>
    </div>
  );
}

function DecisaoScene({ p }: { p: number }) {
  const m = useMemo(() => computeMetrics(EXAMPLE_ROWS, PARAMS), []);
  const k = seg(p, 0.05, 0.4);
  const reason = "O CPA de R$ 19,40 está abaixo do máximo de R$ 24,90: sobra R$ 5,50 por venda. Manter o orçamento e subir dois conceitos novos da H1.";
  const why = "O melhor criativo tem 19 vendas; o critério é chegar a 50 antes de concluir.";
  const tiles: [string, string][] = [
    ["Gasto", brl((m.gasto ?? 0) * k)],
    ["Vendas", String(Math.round((m.vendas ?? 0) * k))],
    ["CPA", brl((m.cpa ?? 0) * k)],
    ["ROAS", ((m.roas ?? 0) * k).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })],
    ["CPA de empate", brl(m.cpa_equilibrio)],
  ];
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Calendário 2027 da professora · Resultados" title="O que os números dizem" />
      <div className="grid grid-cols-5 gap-px border-y border-line bg-line">
        {tiles.map(([a, b]) => (
          <div key={a} className="bg-bg py-3 pr-3"><p className="font-mono text-xs tracking-wide text-muted uppercase">{a}</p><p className="mt-1 font-mono text-2xl tabular">{b}</p></div>
        ))}
      </div>
      <div className="mt-7 grid grid-cols-[minmax(0,1fr)_280px] gap-8" style={{ opacity: seg(p, 0.3, 0.42) }}>
        <div>
          <div className="flex items-center gap-3">
            <p className="font-mono text-xs tracking-wide text-muted uppercase">Consultor</p>
            <Badge tone="brand">continuar</Badge>
            <span className="font-mono text-xs text-muted">confiança 70%</span>
          </div>
          <p className="mt-3 text-lg leading-relaxed">{typed(reason, p, 0.42, 0.72)}</p>
          <p className="mt-4 font-mono text-xs tracking-wide text-muted uppercase">Por que NÃO escalar ainda</p>
          <p className="mt-1 text-base text-muted">{typed(why, p, 0.72, 0.86)}</p>
        </div>
        <div className="flex flex-col items-start gap-3 pt-6">
          <Button data-film-target="registrar">Registrar decisão</Button>
          <Button variant="outline">Discordar</Button>
        </div>
      </div>
    </div>
  );
}

const TOOL_WHAT: Record<string, string> = {
  criativos: "anúncio em imagem", carrosseis: "post em sequência", videos: "roteiro e vídeo", thumbnails: "capa de vídeo",
  paginas: "página de vendas", copies: "textos de anúncio", influencer: "pessoa de IA, com consentimento", fotos: "fotos de produto", slides: "apresentação",
};
const COPIES: [string, string][] = [
  ["H1 · ângulo: dor", "Férias chegando e o calendário de 2027 ainda em branco? Doze meses prontos, um tema por mês. É só imprimir."],
  ["H2 · ângulo: mecanismo", "Datas, projetos e murais de 2027 já pensados por tema do mês, num arquivo só."],
  ["H3 · ângulo: preço", "Menos que um lanche para planejar o ano inteiro da sua turma."],
];

function CriacaoScene({ p }: { p: number }) {
  const picked = p > 0.43;
  const chips: [string, string][] = [["Avatar", "Professora de educação infantil"], ["Dor", "Sem tempo nas férias"], ["Mecanismo", "Tema do mês"], ["Testa", "H1, H2 e H3"]];
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Calendário 2027 da professora · Criação" title="As 9 ferramentas já sabem qual é a oferta" />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-8">
        <div className="grid grid-cols-3 gap-px self-start overflow-hidden rounded-[10px] border border-line bg-line">
          {MENU_ORDER.map((id, k) => {
            const Icon = TOOL_META[id].icon;
            const on = picked && id === "copies";
            return (
              <div
                key={id}
                data-film-target={id === "copies" ? "copies" : undefined}
                className={cn("bg-surface p-3.5 transition-colors", on && "bg-surface-2")}
                style={{ opacity: seg(p, k * 0.018, k * 0.018 + 0.12) }}
              >
                <Icon className={cn("size-5", on && "text-primary-ink")} />
                <p className="mt-2 text-sm font-semibold">{TOOL_META[id].menuLabel}</p>
                <p className="mt-0.5 text-xs text-muted">{TOOL_WHAT[id]}</p>
                {on && <span className="mt-2 block h-[2px] w-8 bg-primary" />}
              </div>
            );
          })}
        </div>
        <div style={{ opacity: seg(p, 0.44, 0.52) }}>
          <p className="font-mono text-xs tracking-wide text-muted uppercase">Copies · DNA da oferta aplicado</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map(([k, v]) => (
              <span key={k} className="rounded-[2px] border border-line bg-surface px-2 py-1 text-xs"><span className="font-mono text-muted uppercase">{k}</span> · {v}</span>
            ))}
          </div>
          <ol className="mt-5 border-t border-line">
            {COPIES.map(([tag, text], k) => {
              const a = 0.54 + k * 0.14;
              const shown = typed(text, p, a, a + 0.13);
              return (
                <li key={tag} className="border-b border-line py-3" style={{ opacity: p > a - 0.01 ? 1 : 0 }}>
                  <p className="font-mono text-xs text-primary-ink">{tag}</p>
                  <p className="mt-1 min-h-12 text-base">{shown}{shown.length > 0 && shown.length < text.length && <span className="ml-px inline-block h-4 w-[2px] translate-y-0.5 bg-primary" />}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}

// Cursor: vai até o alvo (data-film-target) e clica
const CURSOR: Partial<Record<SceneId, { target: string; from: [number, number]; move: [number, number]; click: number }>> = {
  radar: { target: "modelar", from: [1040, 700], move: [0.4, 0.72], click: 0.8 },
  criacao: { target: "copies", from: [1060, 660], move: [0.2, 0.38], click: 0.42 },
  decisao: { target: "registrar", from: [700, 720], move: [0.78, 0.92], click: 0.96 },
};

function Shell({ scene, children }: { scene: SceneId; children: ReactNode }) {
  const nav = [["Painel", false], ["Radar de ofertas", scene === "radar"], ["Ofertas", scene !== "radar" && scene !== "criacao"], ["Aprendizados", false]] as const;
  const tools = ["Criativos", "Carrosséis", "Vídeos", "Thumbnails", "Páginas", "Copies", "Influencer IA", "Fotos Pro", "Slides"];
  return (
    <div className="flex h-full bg-bg text-fg">
      <aside className="flex w-56 shrink-0 flex-col border-r border-line px-3 py-4">
        <div className="flex items-center gap-2 px-2"><BrandMark /><span className="font-display text-lg font-bold">Lança</span></div>
        <nav className="mt-6 space-y-0.5 text-sm">
          {nav.map(([l, on]) => <p key={l} className={cn("rounded-[4px] px-2 py-1.5", on ? "bg-surface-2 text-fg" : "text-muted")}>{l}</p>)}
        </nav>
        <p className="mt-6 px-2 font-mono text-xs text-muted uppercase">Ferramentas</p>
        <nav className="mt-2 space-y-0.5 text-sm text-muted">{tools.map((t) => <p key={t} className={cn("rounded-[4px] px-2 py-1", scene === "criacao" && t === "Copies" && "bg-surface-2 text-fg")}>{t}</p>)}</nav>
      </aside>
      <div className="relative min-w-0 flex-1 overflow-hidden">{children}</div>
    </div>
  );
}

export function ProductFilm({ reduced }: { reduced: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { amount: 0.35 });
  const [scale, setScale] = useState(0.5);
  const [t, setT] = useState(reduced ? SCENES[0].dur - 0.01 : 0);
  const [playing, setPlaying] = useState(!reduced);
  const [target, setTarget] = useState<[number, number] | null>(null);
  const last = useRef(0);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / W));
    ro.observe(el);
    setScale(el.clientWidth / W);
    return () => ro.disconnect();
  }, []);

  useAnimationFrame((_, delta) => {
    if (!playing || !inView || document.hidden) return;
    last.current += delta / 1000;
    if (last.current < 1 / 40) return; // ~40 quadros por segundo bastam e poupam o processador
    const step = last.current;
    last.current = 0;
    setT((x) => (x + step) % TOTAL);
  });

  const { i, p, start } = sceneAt(t);
  const scene = SCENES[i];
  const cur = CURSOR[scene.id];

  // Mede o alvo do cursor na tela virtual (em pixels da tela, antes da escala)
  useLayoutEffect(() => {
    if (!cur || !screen.current) { setTarget(null); return; }
    const id = window.setTimeout(() => {
      const s = screen.current!.getBoundingClientRect();
      const el = screen.current!.querySelector(`[data-film-target="${cur.target}"]`);
      if (!el) return setTarget(null);
      const r = el.getBoundingClientRect();
      setTarget([(r.left - s.left + r.width / 2) / scale, (r.top - s.top + r.height / 2) / scale]);
    }, 80);
    return () => window.clearTimeout(id);
  }, [scene.id, scale, cur]);

  const jump = useCallback((k: number) => {
    let acc = 0;
    for (let j = 0; j < k; j++) acc += SCENES[j].dur;
    // Com "menos movimento", o capítulo abre já no estado final
    setT(reduced ? acc + SCENES[k].dur - 0.01 : acc + 0.001);
  }, [reduced]);

  useEffect(() => { if (reduced) setPlaying(false); }, [reduced]);

  let cursorXY: [number, number] | null = null;
  if (cur && target) {
    const m = seg(p, cur.move[0], cur.move[1]);
    cursorXY = [cur.from[0] + (target[0] - cur.from[0]) * m, cur.from[1] + (target[1] - cur.from[1]) * m];
  }
  const clicking = !!cur && p >= cur.click && p < cur.click + 0.06;
  const host = typeof window !== "undefined" ? window.location.host : "lanca.app";
  const path = scene.id === "radar" ? "/radar" : "/ofertas/calendario-2027";

  return (
    <figure className="m-0">
      <div className="overflow-hidden rounded-[10px] border border-line bg-bg shadow-[0_30px_80px_-40px_rgba(14,14,12,0.35)]">
        <div className="flex h-9 items-center gap-3 border-b border-line px-4">
          <span className="truncate font-mono text-xs text-muted">{host}{path}</span>
          <span className="ml-auto hidden shrink-0 font-mono text-xs text-muted sm:inline">radar real · oferta e vendas de exemplo</span>
        </div>
        <div ref={box} className="relative w-full overflow-hidden" style={{ height: H * scale }}>
          <div ref={screen} aria-hidden="true" inert className="absolute top-0 left-0 origin-top-left select-none" style={{ width: W, height: H, transform: `scale(${scale})` }}>
            <Shell scene={scene.id}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={scene.id}
                  className="absolute inset-0"
                  initial={reduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: EASE.out }}
                >
                  {scene.id === "radar" && <RadarScene p={p} />}
                  {scene.id === "dossie" && <DossieScene p={p} />}
                  {scene.id === "economia" && <EconomiaScene p={p} />}
                  {scene.id === "criacao" && <CriacaoScene p={p} />}
                  {scene.id === "decisao" && <DecisaoScene p={p} />}
                </motion.div>
              </AnimatePresence>
            </Shell>
            {cursorXY && !reduced && (
              <div className="pointer-events-none absolute z-10" style={{ left: cursorXY[0], top: cursorXY[1] }}>
                <AnimatePresence>
                  {clicking && (
                    <motion.span
                      key="ring"
                      className="absolute -top-5 -left-5 size-10 rounded-full border-2 border-primary"
                      initial={{ scale: 0.3, opacity: 1 }}
                      animate={{ scale: 1.4, opacity: 0 }}
                      transition={{ duration: 0.45, ease: EASE.out }}
                    />
                  )}
                </AnimatePresence>
                <svg width="22" height="26" viewBox="0 0 22 26" className="drop-shadow-[0_2px_3px_rgba(14,14,12,0.35)]">
                  <path d="M2 2 L2 21 L7.5 16 L11 24 L14.5 22.5 L11 14.8 L18.5 14.8 Z" fill="var(--fg)" stroke="var(--bg)" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Legenda sincronizada (lida em qualquer tamanho de tela) e capítulos */}
      <figcaption className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div>
          <p className="min-h-14 max-w-3xl text-lg text-fg md:text-xl" aria-live="polite">{scene.caption}</p>
          <p className="mt-1 font-mono text-xs text-muted sm:hidden">radar real · oferta e vendas de exemplo</p>
        </div>
        <button
          type="button"
          onClick={() => setPlaying((v) => !v)}
          className="press inline-flex h-11 items-center gap-2 justify-self-start rounded-[4px] border border-line-strong px-4 text-sm text-fg hover:border-muted"
        >
          {playing ? <><Pause className="size-4" /> Pausar</> : <><Play className="size-4" /> {reduced ? "Tocar" : "Continuar"}</>}
        </button>
      </figcaption>
      <ol className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 md:grid-cols-5" aria-label="Capítulos do vídeo">
        {SCENES.map((s, k) => {
          const fill = k < i ? 1 : k === i ? clamp01((t - start) / s.dur) : 0;
          return (
            <li key={s.id}>
              <button type="button" onClick={() => jump(k)} aria-current={k === i ? "step" : undefined} className="block w-full text-left">
                <span className="block h-[2px] w-full bg-line">
                  <span className="block h-full bg-fg" style={{ width: `${fill * 100}%` }} />
                </span>
                <span className={cn("mt-2 block font-mono text-xs tracking-wide uppercase", k === i ? "text-fg" : "text-muted")}>
                  {String(k + 1).padStart(2, "0")} · {s.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
