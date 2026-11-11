import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useAnimationFrame, useInView } from "motion/react";
import { Pause, Play } from "lucide-react";
import { RadarBoard } from "../RadarBoard";
import { PhaseRail } from "../offers/PhaseRail";
import { BrandMark } from "../Logo";
import { Badge, Button } from "../ui";
import { computeMetrics, type MetricRow } from "../../lib/economics";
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
const SIDEBAR = 224; // largura da barra lateral do app na tela virtual (some no celular)
const H = 760;

const SCENES = [
  { id: "mineracao", dur: 7, title: "Mineração", caption: "Toda segunda e quinta o radar minera de novo e mostra quem sobe, quem entra e quem cai. (Gráfico ilustrativo.)" },
  { id: "radar", dur: 7, title: "Radar", caption: "Cada oferta vem com o porquê: só o que foi medido, com etiqueta de fato, hipótese ou alerta. Dados reais da mineração de 08/11." },
  { id: "organizacao", dur: 5, title: "Organização", caption: "Cada oferta anda num trilho de fases e portões. Você vê onde cada uma está e o que falta." },
  { id: "dossie", dur: 6, title: "DNA", caption: "Um clique em Começar esta oferta e ela nasce com o DNA da referência. Em Sua voz, seus textos reais: a IA escreve do seu jeito." },
  { id: "criacao", dur: 6.5, title: "Copy", caption: "As ferramentas já recebem o DNA: a copy mostra de onde veio, e frase pronta é marcada antes de publicar." },
  { id: "criativos", dur: 6, title: "Criativos", caption: "Peças reais geradas no Lança, cada uma ligada a uma hipótese para testar. Baixe uma por uma ou todas num .zip." },
  { id: "pagina", dur: 6, title: "Página", caption: "A página de vendas sai pronta para editar: publique no link do app ou baixe o HTML e hospede onde quiser." },
  { id: "video", dur: 6, title: "Vídeo", caption: "No Editor de Vídeo, os criativos viram um anúncio 9:16 com texto e música, sem gastar créditos. Exporta em MP4." },
  { id: "noar", dur: 6, title: "No ar", caption: "Checklist antes de gastar, kit da oferta num .zip e a copy já nos campos do Gerenciador do Meta." },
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
const PARAMS = { preco: 27, bump: 17, taxa_pct: 0.099, taxa_fixa: 2.49 };

// ---------- Abertura: a mineração acompanhando quem sobe (gráfico ilustrativo) ----------

const M_DATES = ["13/10", "16/10", "20/10", "23/10", "27/10", "30/10", "03/11", "06/11"];
const M_SERIES: { name: string; pts: number[]; lead?: boolean; nova?: boolean; falling?: boolean }[] = [
  { name: "Calendário escolar", pts: [8, 12, 19, 27, 41, 58, 79, 100], lead: true },
  { name: "Doces sem forno", pts: [30, 34, 37, 45, 48, 52, 57, 61] },
  { name: "Estudo bíblico", pts: [0, 0, 0, 0, 4, 11, 22, 36], nova: true },
  { name: "Kit de Natal", pts: [2, 3, 5, 9, 13, 18, 22, 27] },
  { name: "Planilha financeira", pts: [18, 19, 21, 20, 22, 23, 22, 21] },
  { name: "Dieta low carb", pts: [44, 41, 36, 31, 25, 19, 14, 9], falling: true },
];
const CW = 730; // largura útil do gráfico (SVG), sobra espaço à direita para as etiquetas
const CH = 360; // altura útil
const CX0 = 40;
const CY0 = 24;
const MAXV = 110;
const mx = (k: number) => CX0 + (k / (M_DATES.length - 1)) * CW;
const my = (v: number) => CY0 + CH - (v / MAXV) * CH;
/** Ponta de uma série no instante r (0 a 1 do eixo): posição e valor interpolados. */
function headAt(pts: number[], r: number) {
  const f = clamp01(r) * (pts.length - 1);
  const k = Math.min(pts.length - 2, Math.floor(f));
  const v = pts[k] + (pts[k + 1] - pts[k]) * (f - k);
  return { x: CX0 + (f / (pts.length - 1)) * CW, y: my(v), v };
}
// Onde o gráfico fica na tela virtual (para a câmera mirar a ponta da linha que lidera)
const CHART_LEFT = 284;
const CHART_TOP = 214;
const mineReveal = (p: number) => seg(p, 0.06, 0.78);

/** Câmera da abertura: aproxima na ponta da linha que lidera enquanto ela sobe, depois abre de novo. */
function mineCamera(p: number, shift = 0) {
  const h = headAt(M_SERIES[0].pts, mineReveal(p));
  const z = 1 + 0.95 * seg(p, 0.08, 0.42) - 0.95 * seg(p, 0.8, 0.97);
  return { transformOrigin: `${CHART_LEFT - shift + h.x}px ${CHART_TOP + h.y}px`, transform: `scale(${z.toFixed(4)})` };
}

function MineracaoScene({ p }: { p: number }) {
  const r = mineReveal(p);
  const clipW = CX0 + r * CW;
  const heads = M_SERIES.map((s) => ({ s, h: headAt(s.pts, r) }));
  // Etiquetas sem se sobrepor: ordena pela altura e afasta no mínimo 26 px
  const sorted = [...heads].sort((a, b) => a.h.y - b.h.y);
  let lastY = -Infinity;
  const labelY = new Map<string, number>();
  for (const it of sorted) { const y = Math.max(it.h.y, lastY + 26); labelY.set(it.s.name, y); lastY = y; }
  const leadPath = M_SERIES[0].pts.map((v, k) => `${k ? "L" : "M"}${mx(k)},${my(v)}`).join(" ");
  const pulse = (p * 6) % 1;
  const reading = Math.min(M_DATES.length, 1 + Math.floor(r * (M_DATES.length - 1) + 0.001));
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Radar de ofertas · mineração toda segunda e quinta" title="Quem está subindo, leitura a leitura" />
      <div className="rounded-2xl border border-line bg-surface p-6">
        <div className="mb-3 flex items-baseline justify-between">
          <p className="text-sm font-medium">Anúncios ativos por mineração</p>
          <p className="font-mono text-xs text-muted">leitura {String(reading).padStart(2, "0")} de {M_DATES.length} · {M_DATES[reading - 1]}</p>
        </div>
        <svg width={CX0 + CW + 150} height={CY0 + CH + 34} className="block overflow-visible">
          <defs>
            <linearGradient id="film-lead" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="var(--fg)" stopOpacity="0.16" />
              <stop offset="1" stopColor="var(--fg)" stopOpacity="0" />
            </linearGradient>
            <clipPath id="film-reveal"><rect x="0" y="0" width={clipW} height={CY0 + CH + 4} /></clipPath>
          </defs>
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1={CX0} x2={CX0 + CW} y1={my(v)} y2={my(v)} stroke="var(--line)" strokeDasharray="2 6" />
              <text x={CX0 - 10} y={my(v) + 4} textAnchor="end" className="fill-muted font-mono text-[11px]">{v}</text>
            </g>
          ))}
          {M_DATES.map((d, k) => (
            <text key={d} x={mx(k)} y={CY0 + CH + 24} textAnchor="middle" className={cn("font-mono text-[11px]", k < reading ? "fill-fg" : "fill-muted")}>{d}</text>
          ))}
          <g clipPath="url(#film-reveal)">
            <path d={`${leadPath} L${mx(M_DATES.length - 1)},${CY0 + CH} L${CX0},${CY0 + CH} Z`} fill="url(#film-lead)" />
            {M_SERIES.map((s) => (
              <polyline
                key={s.name}
                points={s.pts.map((v, k) => `${mx(k)},${my(v)}`).join(" ")}
                fill="none"
                stroke="var(--fg)"
                strokeOpacity={s.lead ? 1 : s.falling ? 0.35 : 0.5}
                strokeWidth={s.lead ? 3.5 : 2}
                strokeDasharray={s.falling ? "6 6" : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ))}
          </g>
          {/* Linha de varredura: a mineração do momento */}
          <line x1={clipW} x2={clipW} y1={CY0 - 6} y2={CY0 + CH} stroke="var(--fg)" strokeOpacity="0.25" />
          {heads.map(({ s, h }) => (
            <g key={s.name} opacity={s.nova && h.v < 0.5 ? 0 : 1}>
              {s.lead && <circle cx={h.x} cy={h.y} r={6 + pulse * 14} fill="none" stroke="var(--fg)" strokeOpacity={0.5 * (1 - pulse)} />}
              <circle cx={h.x} cy={h.y} r={s.lead ? 6 : 4} fill={s.lead ? "var(--fg)" : "var(--bg)"} stroke="var(--fg)" strokeWidth="2" />
              <line x1={h.x + 8} x2={h.x + 18} y1={h.y} y2={labelY.get(s.name)!} stroke="var(--line-strong)" />
              <foreignObject x={h.x + 20} y={labelY.get(s.name)! - 12} width="190" height="24">
                <div className={cn("inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[11px] whitespace-nowrap", s.lead ? "border-fg bg-fg text-bg" : "border-line bg-bg text-fg")}>
                  <span className="font-medium">{s.name}</span>
                  <span className="font-mono tabular">{Math.round(h.v)}</span>
                  {s.nova && <span className="font-mono opacity-70">nova</span>}
                  {s.falling && <span className="font-mono opacity-70">caindo</span>}
                </div>
              </foreignObject>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

// ---------- Cenas ----------

// Cabeçalho das telas do app, sem a animação de entrada (no vídeo quem anima é a linha do tempo)
function Head({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-6">
      <p className="mb-2 font-mono text-xs text-muted">{eyebrow}</p>
      <h1 className="font-display text-4xl font-bold">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-base text-muted">{subtitle}</p>}
    </div>
  );
}

function RadarScene({ p }: { p: number }) {
  const focus = p > 0.5 ? OFFERS[0].offer_key : null;
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Radar de ofertas" title="O que está escalando, e por quê" subtitle="Ofertas low ticket com anúncios ativos na Biblioteca de Anúncios do Meta." />
      <dl className="mb-5 flex border-y border-line font-mono text-sm">
        {[["Ofertas", "6"], ["Minerações", "1"], ["Variação", "na 2ª mineração"], ["Próxima leitura", "Seg., 09/11"]].map(([k, v], i) => (
          <div key={k} className={cn("py-2.5 pr-6", i > 0 && "border-l border-line pl-6")}>
            <dt className="text-xs text-muted">{k}</dt>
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
        openWhy={p > 0.3 ? OFFERS[0].offer_key : null}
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
  ["Sua voz", "\"Prof, sei que dezembro é corrido...\" (3 posts seus que funcionaram)"],
  ["Upsell", "[INSERIR upsell]"],
];

const ORG: { name: string; ref: string; fase: OfferPhase; next: string; nova?: boolean }[] = [
  { name: "Calendário 2027 da professora", ref: "do radar · Atividades infantil", fase: "analise", next: "G1 · abrir o funil da referência", nova: true },
  { name: "Lembrancinhas de Natal", ref: "do radar · Alice Silva", fase: "criacao", next: "G3 · testar checkout e pixel" },
  { name: "Receitas sem forno", ref: "ideia própria", fase: "em_teste", next: "G4 · 12 de 50 vendas no melhor criativo" },
];

function OrganizacaoScene({ p }: { p: number }) {
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Ofertas" title="Cada oferta no seu ponto do trilho" subtitle="Da análise da referência à decisão, com o que falta para o próximo portão." />
      <ol className="border-t border-line">
        {ORG.map((o, k) => (
          <li key={o.name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] items-center gap-6 border-b border-line py-5" style={{ opacity: seg(p, 0.05 + k * 0.08, 0.18 + k * 0.08) }}>
            <div className="min-w-0">
              <p className="flex items-center gap-2 font-medium">{o.name}{o.nova && <Badge tone="brand">nova</Badge>}</p>
              <p className="text-sm text-muted">{o.ref}</p>
              <p className="mt-2 text-sm"><span className="font-mono text-xs text-muted">Falta</span> · {o.next}</p>
            </div>
            <PhaseRail fase={o.fase} />
            <Button size="sm" variant={k === 0 ? "primary" : "outline"} data-film-target={k === 0 ? "abrir" : undefined}>Abrir</Button>
          </li>
        ))}
      </ol>
    </div>
  );
}

function DossieScene(
{ p }: { p: number }) {
  const fase: OfferPhase = p < 0.55 ? "analise" : "modelagem";
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Oferta · modelada do radar" title="Calendário 2027 da professora" />
      <div className="mb-8 max-w-3xl pt-4"><PhaseRail fase={fase} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)_260px] gap-8">
        <dl className="border-t border-line">
          {DNA.map(([k, v], i) => {
            const a = 0.06 + i * 0.115;
            const text = typed(v, p, a, a + 0.12);
            return (
              <div key={k} className="grid grid-cols-[140px_minmax(0,1fr)] gap-4 border-b border-line py-3">
                <dt className="font-mono text-xs text-muted">{k}</dt>
                <dd className={cn("min-h-6 text-base", v.startsWith("[INSERIR") ? "font-mono text-sm text-warning" : "text-fg")}>
                  {text}{text.length > 0 && text.length < v.length && <span className="ml-px inline-block h-4 w-[2px] translate-y-0.5 bg-primary" />}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className="space-y-3 text-sm">
          <p className="font-mono text-xs text-muted">Portão G1 · Evidência</p>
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
          <div key={a} className="bg-bg py-3 pr-3"><p className="font-mono text-xs text-muted">{a}</p><p className="mt-1 font-mono text-2xl tabular">{b}</p></div>
        ))}
      </div>
      <div className="mt-7 grid grid-cols-[minmax(0,1fr)_280px] gap-8" style={{ opacity: seg(p, 0.3, 0.42) }}>
        <div>
          <div className="flex items-center gap-3">
            <p className="font-mono text-xs text-muted">Consultor</p>
            <Badge tone="brand">continuar</Badge>
            <span className="font-mono text-xs text-muted">confiança 70%</span>
          </div>
          <p className="mt-3 text-lg leading-relaxed">{typed(reason, p, 0.42, 0.72)}</p>
          <p className="mt-4 font-mono text-xs text-muted">Por que NÃO escalar ainda</p>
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
        <div className="grid grid-cols-3 gap-px self-start overflow-hidden rounded-2xl border border-line bg-line">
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
          <p className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-fill px-2.5 py-1 text-muted">Escrita com o DNA de <span className="text-fg">Calendário 2027</span></span>
            <span className="rounded-full bg-fill px-2.5 py-1 text-muted">Na sua voz</span>
            <span className="rounded-full bg-success/12 px-2.5 py-1 text-success" style={{ opacity: seg(p, 0.9, 0.96) }}>0 frases prontas</span>
          </p>
          <p className="mt-4 font-mono text-xs text-muted">Copies · DNA da oferta aplicado</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map(([k, v]) => (
              <span key={k} className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs"><span className="font-mono text-muted">{k}</span> · {v}</span>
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

// ---------- Criativos, página, vídeo e no ar (11/11/2026: o fluxo operacional inteiro) ----------
// As imagens são criativos gerados na própria plataforma (public/landing/criativos) e a página é um modelo real
// do app (public/page-templates): nada de mockup de banco de imagem.

const SHOTS: [string, string][] = [
  ["protetor-solar", "hipótese · cena do dia"], ["vida-saudavel", "hipótese · contraste"], ["5-perguntas", "hipótese · checklist"],
  ["quanto-dinheiro", "hipótese · perda"], ["preco-valor", "hipótese · objeção"], ["instagram-nao-funciona", "hipótese · crença"],
];

function CriativosScene({ p }: { p: number }) {
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Criativos · peças reais geradas no Lança" title="Cada criativo testa uma hipótese" />
      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-muted">{Math.min(6, Math.floor(seg(p, 0.04, 0.62) * 6.99))} de 6 prontos · Nano Banana 2</p>
        <Button size="sm" variant="outline" data-film-target="zip" style={{ opacity: seg(p, 0.6, 0.68) }}>Baixar todos (.zip)</Button>
      </div>
      <div className="grid grid-cols-6 gap-3">
        {SHOTS.map(([n, tag], k) => {
          const a = 0.04 + k * 0.095;
          const on = seg(p, a, a + 0.1);
          return (
            <div key={n} style={{ opacity: on, transform: `translateY(${(1 - on) * 14}px) scale(${0.96 + on * 0.04})` }}>
              <img src={`/landing/criativos/${n}.jpg`} alt="" className="aspect-[4/5] w-full rounded-xl object-cover ring-1 ring-line" />
              <p className="mt-2 font-mono text-xs text-primary-ink">{tag}</p>
              <p className="text-xs text-muted">Salvar · Baixar</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PaginaScene({ p }: { p: number }) {
  const PW = 1280;
  const PH = 3200;
  const k = 0.5; // escala da página dentro da tela virtual
  const travel = (PH - 1000) * seg(p, 0.12, 0.85);
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Páginas · modelo real do app" title="Página de vendas pronta para editar" />
      <div className="grid grid-cols-[minmax(0,1fr)_240px] gap-6">
        <div className="relative h-[500px] overflow-hidden rounded-2xl ring-1 ring-line">
          <div className="absolute top-0 left-0 origin-top-left" style={{ width: PW, height: PH, transform: `scale(${k}) translateY(${-travel}px)` }}>
            <iframe src="/page-templates/jardinagem.html" title="Página gerada no app (modelo)" loading="lazy" tabIndex={-1} sandbox="" className="pointer-events-none h-full w-full border-0 bg-white" />
          </div>
        </div>
        <div className="space-y-3 text-sm">
          {[["Editar texto e imagens", 0.2], ["Seções: mover, duplicar, criar com IA", 0.32], ["Publicar em /p/calendario-2027", 0.44], ["Baixar o HTML", 0.56]].map(([t, a]) => (
            <p key={t as string} className="flex items-center gap-2 rounded-xl bg-fill/60 px-3 py-2.5" style={{ opacity: seg(p, a as number, (a as number) + 0.08) }}>{t}</p>
          ))}
          <Button size="sm" className="mt-2 w-full" data-film-target="publicar" style={{ opacity: seg(p, 0.6, 0.68) }}>Publicar</Button>
        </div>
      </div>
    </div>
  );
}

const CLIPS = ["vida-saudavel", "protetor-solar", "quanto-dinheiro"];
const CAPTIONS = ["ASSISTA ATÉ O FIM", "VEJA COMO FUNCIONA", "TOQUE EM SAIBA MAIS"];

function VideoScene({ p }: { p: number }) {
  const head = seg(p, 0.08, 0.82); // cursor de reprodução na linha do tempo
  const clip = Math.min(2, Math.floor(head * 3));
  const exporting = seg(p, 0.82, 0.97);
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Editor de Vídeo · com criativos gerados no Lança" title="Os criativos viram um anúncio em vídeo" />
      <div className="grid grid-cols-[230px_minmax(0,1fr)] gap-8">
        <div className="relative aspect-[9/16] overflow-hidden rounded-2xl bg-black">
          <img src={`/landing/criativos/${CLIPS[clip]}.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <span className="absolute inset-x-4 bottom-[9%] rounded-full bg-[#ffffff] py-1.5 text-center font-display text-sm font-extrabold text-[#1d1d1f]">{CAPTIONS[clip]}</span>
        </div>
        <div className="flex flex-col justify-between gap-5">
          <div className="flex flex-wrap gap-1.5 text-xs">
            {["Dividir", "Velocidade 1,5x", "Legenda", "Música", "9:16", "não gasta créditos"].map((c) => <span key={c} className="rounded-full bg-fill px-2.5 py-1 text-muted">{c}</span>)}
          </div>
          <div className="relative space-y-2 rounded-2xl bg-surface p-3 ring-1 ring-line">
            {[["Texto", CAPTIONS], ["Vídeo", CLIPS], ["Áudio", ["trilha.mp3"]]].map(([label, items]) => (
              <div key={label as string} className="flex h-12 items-center gap-3">
                <span className="w-12 text-xs text-muted">{label as string}</span>
                <div className="relative flex h-full flex-1 gap-1">
                  {(items as string[]).map((it) => (
                    <span key={it} className="flex-1 overflow-hidden rounded-md bg-cover bg-center px-2 text-[11px] leading-[48px] ring-1 ring-line-strong" style={label === "Vídeo" ? { backgroundImage: `url(/landing/criativos/${it}.jpg)` } : { background: "var(--bg)" }}>
                      {label === "Vídeo" ? "" : it}
                    </span>
                  ))}
                </div>
              </div>
            ))}
            <span className="pointer-events-none absolute top-2 bottom-2 w-[2px] rounded-full bg-fg" style={{ left: `calc(4.75rem + (100% - 5.5rem) * ${head})` }} />
          </div>
          <div className="flex items-center gap-3 rounded-full bg-surface py-2 pr-2 pl-5 ring-1 ring-line">
            <span className="flex-1 text-sm">{exporting >= 1 ? "anuncio-9x16.mp4 pronto" : "Exportando MP4 para o anúncio"}</span>
            <span className="relative h-1.5 w-40 overflow-hidden rounded-full bg-fill"><span className="absolute inset-y-0 left-0 rounded-full bg-fg" style={{ width: `${exporting * 100}%` }} /></span>
            <Button size="sm">Baixar MP4</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

const PRE = ["Checkout testado no celular", "Pixel e eventos de compra disparando", "Página publicada e rápida", "Termos e política no rodapé", "Criativos e copy no kit"];

function NoArScene({ p }: { p: number }) {
  const moved = p > 0.86;
  return (
    <div className="px-8 pt-7">
      <Head eyebrow="Calendário 2027 da professora · Pré-lançamento" title="Conferido antes de gastar, e no ar" />
      <div className="mb-7 max-w-3xl"><PhaseRail fase={moved ? "em_teste" : "pre_lancamento"} /></div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8">
        <div className="space-y-2.5 text-base">
          <p className="font-mono text-xs text-muted">Portão G3 · Pronto para o ar</p>
          {PRE.map((t, i) => {
            const on = p > 0.08 + i * 0.09;
            return <p key={t} className={cn("flex gap-2.5 transition-colors", on ? "text-fg" : "text-muted")}><span className="font-mono">{on ? "[x]" : "[ ]"}</span>{t}</p>;
          })}
        </div>
        <div className="space-y-3" style={{ opacity: seg(p, 0.5, 0.58) }}>
          <div className="flex items-center justify-between rounded-2xl bg-surface p-4 ring-1 ring-line">
            <div><p className="font-medium">kit-calendario-2027.zip</p><p className="text-sm text-muted">ficha da oferta, 6 criativos, 3 copies, vídeo</p></div>
            <Button size="sm" variant="outline" data-film-target="kit">Baixar kit</Button>
          </div>
          <div className="rounded-2xl bg-surface p-4 ring-1 ring-line">
            <div className="flex items-center justify-between"><p className="font-medium">Copy para o Gerenciador</p><Button size="sm" variant="outline">Copiar para o Meta</Button></div>
            <p className="mt-3 font-mono text-xs text-muted">TEXTO PRINCIPAL</p>
            <p className="text-sm">{typed(COPIES[0][1], p, 0.62, 0.8)}</p>
            <p className="mt-2 font-mono text-xs text-muted">TÍTULO</p>
            <p className="text-sm">{typed("Seu 2027 pronto numa tarde", p, 0.8, 0.86)}</p>
          </div>
          <AnimatePresence>
            {moved && (
              <motion.p initial={{ opacity: 0, scale: 1.2, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: -3 }} transition={{ duration: DUR.ceremony, ease: EASE.out }} className="inline-block border-2 border-primary px-2 py-1 font-mono text-sm text-primary-ink">
                Em teste · 12/11
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

// Cursor: vai até o alvo (data-film-target) e clica
const CURSOR: Partial<Record<SceneId, { target: string; from: [number, number]; move: [number, number]; click: number }>> = {
  radar: { target: "modelar", from: [1040, 700], move: [0.4, 0.72], click: 0.8 },
  organizacao: { target: "abrir", from: [1100, 640], move: [0.45, 0.75], click: 0.84 },
  criacao: { target: "copies", from: [1060, 660], move: [0.2, 0.38], click: 0.42 },
  criativos: { target: "zip", from: [700, 700], move: [0.66, 0.8], click: 0.84 },
  pagina: { target: "publicar", from: [700, 300], move: [0.68, 0.82], click: 0.86 },
  noar: { target: "kit", from: [600, 700], move: [0.56, 0.68], click: 0.72 },
  decisao: { target: "registrar", from: [700, 720], move: [0.78, 0.92], click: 0.96 },
};

const TOOL_OF: Partial<Record<SceneId, string>> = { criacao: "Copies", criativos: "Criativos", pagina: "Páginas", video: "Editor de Vídeo" };

function Shell({ scene, compact, children }: { scene: SceneId; compact: boolean; children: ReactNode }) {
  const nav = [["Início", false], ["Radar de ofertas", scene === "radar" || scene === "mineracao"], ["Minhas ofertas", scene !== "radar" && scene !== "mineracao" && !TOOL_OF[scene]], ["Aprendizados", false]] as const;
  const tools = ["Criativos", "Carrosséis", "Vídeos", "Editor de Vídeo", "Thumbnails", "Páginas", "Copies", "Influencer IA", "Fotos Pro", "Slides"];
  return (
    <div className="flex h-full bg-bg text-fg">
      <aside className={cn("w-56 shrink-0 flex-col border-r border-line px-3 py-4", compact ? "hidden" : "flex")}>
        <div className="flex items-center gap-2 px-2"><BrandMark /><span className="font-display text-lg font-bold">Lança</span></div>
        <nav className="mt-6 space-y-0.5 text-sm">
          {nav.map(([l, on]) => <p key={l} className={cn("rounded-full px-3 py-1.5", on ? "bg-surface-2 text-fg" : "text-muted")}>{l}</p>)}
        </nav>
        <p className="mt-6 px-2 font-mono text-xs text-muted">Ferramentas</p>
        <nav className="mt-2 space-y-0.5 text-sm text-muted">{tools.map((t) => <p key={t} className={cn("rounded-full px-3 py-1", TOOL_OF[scene] === t && "bg-surface-2 text-fg")}>{t}</p>)}</nav>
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
  const [compact, setCompact] = useState(false);
  const [t, setT] = useState(reduced ? SCENES[0].dur - 0.01 : 0);
  const [playing, setPlaying] = useState(!reduced);
  const [target, setTarget] = useState<[number, number] | null>(null);
  const last = useRef(0);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => { const c = el.clientWidth < 640; setCompact(c); setScale(el.clientWidth / (c ? W - SIDEBAR : W)); };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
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
  const PATHS: Partial<Record<SceneId, string>> = { radar: "/radar", mineracao: "/radar", criacao: "/copies?oferta=calendario-2027", criativos: "/criativos?oferta=calendario-2027", pagina: "/paginas", video: "/editor" };
  const path = PATHS[scene.id] ?? "/ofertas/calendario-2027";

  return (
    <figure className="m-0">
      <div className="overflow-hidden rounded-2xl border border-line bg-bg shadow-[0_30px_80px_-40px_rgba(0,0,0,0.35)]">
        <div className="flex h-9 items-center gap-3 border-b border-line px-4">
          <span className="truncate font-mono text-xs text-muted">{host}{path}</span>
          <span className="ml-auto hidden shrink-0 font-mono text-xs text-muted sm:inline">radar real de 08/11 · gráfico, oferta e vendas de exemplo</span>
        </div>
        <div ref={box} className="relative w-full overflow-hidden" style={{ height: H * scale }}>
          <div ref={screen} aria-hidden="true" inert className="absolute top-0 left-0 origin-top-left select-none" style={{ width: compact ? W - SIDEBAR : W, height: H, transform: `scale(${scale})`, ["--radius-control" as string]: "999px" }}>
            <div className="h-full w-full" style={scene.id === "mineracao" ? mineCamera(p, compact ? SIDEBAR : 0) : undefined}>
            <Shell scene={scene.id} compact={compact}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={scene.id}
                  className="absolute inset-0"
                  initial={reduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.28, ease: EASE.out }}
                >
                  {scene.id === "mineracao" && <MineracaoScene p={p} />}
                  {scene.id === "radar" && <RadarScene p={p} />}
                  {scene.id === "dossie" && <DossieScene p={p} />}
                  {scene.id === "organizacao" && <OrganizacaoScene p={p} />}
                  {scene.id === "criacao" && <CriacaoScene p={p} />}
                  {scene.id === "criativos" && <CriativosScene p={p} />}
                  {scene.id === "pagina" && <PaginaScene p={p} />}
                  {scene.id === "video" && <VideoScene p={p} />}
                  {scene.id === "noar" && <NoArScene p={p} />}
                  {scene.id === "decisao" && <DecisaoScene p={p} />}
                </motion.div>
              </AnimatePresence>
            </Shell>
            </div>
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
                <svg width="22" height="26" viewBox="0 0 22 26" className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]">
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
          <p className="min-h-14 max-w-3xl text-base text-fg sm:text-lg md:text-xl" aria-live="polite">{scene.caption}</p>
          <p className="mt-1 font-mono text-xs text-muted sm:hidden">radar real de 08/11 · gráfico, oferta e vendas de exemplo</p>
        </div>
        <button
          type="button"
          onClick={() => setPlaying((v) => !v)}
          className="press inline-flex h-10 items-center gap-2 justify-self-start rounded-full bg-fill px-5 text-sm text-fg hover:brightness-95"
        >
          {playing ? <><Pause className="size-4" /> Pausar</> : <><Play className="size-4" /> {reduced ? "Tocar" : "Continuar"}</>}
        </button>
      </figcaption>
      <ol className="-mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-5 sm:gap-y-4 sm:overflow-visible sm:px-0" aria-label="Capítulos do vídeo">
        {SCENES.map((s, k) => {
          const fill = k < i ? 1 : k === i ? clamp01((t - start) / s.dur) : 0;
          return (
            <li key={s.id} className="min-w-[124px] sm:min-w-0">
              <button type="button" onClick={() => jump(k)} aria-current={k === i ? "step" : undefined} className="block w-full text-left">
                <span className="block h-[3px] w-full overflow-hidden rounded-full bg-line-strong">
                  <span className="block h-full rounded-full bg-fg" style={{ width: `${fill * 100}%` }} />
                </span>
                <span className={cn("mt-2 block font-mono text-xs ", k === i ? "text-fg" : "text-muted")}>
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
