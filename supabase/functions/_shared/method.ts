// Prompts e limpeza das respostas das ações de IA do método (análise, modelagem, consultor).
// Regras do OS valem aqui: separar FATOS / HIPÓTESES / DECISÃO / CONFIANÇA, etiquetar a evidência e nunca inventar
// prova. As regras completas e editáveis vêm da base de conhecimento (offerContext.ts).

export type Evidence = "VISTO" | "INFERIDO" | "FALTA DADO";
export interface Claim { texto: string; evidencia: Evidence }

const s = (v: unknown, max = 1500) => String(v ?? "").trim().slice(0, max);
const arr = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);
const ev = (v: unknown): Evidence => {
  const x = s(v, 20).toUpperCase();
  return x.startsWith("VIS") ? "VISTO" : x.startsWith("INF") ? "INFERIDO" : "FALTA DADO";
};
const claim = (v: unknown): Claim => {
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return { texto: s(o.texto), evidencia: ev(o.evidencia) };
  }
  return { texto: s(v), evidencia: "INFERIDO" };
};
const pct = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

const RULES = `Regras que não se quebram:
- Responda em português do Brasil, frases curtas e concretas.
- Nunca invente prova, número, depoimento ou resultado. Se faltar, diga [FALTA DADO] ou use [INSERIR ...].
- Etiquete a evidência de cada afirmação: VISTO (está no material ou nos números), INFERIDO (dedução sua) ou FALTA DADO.
- Separe FATOS de HIPÓTESES. Hipótese sempre vem com como testar.
- Modele o mecanismo; nunca copie texto, imagem ou marca de terceiros.
- Devolva só o JSON pedido, sem texto fora dele.`;

// ---------------------------------------------------------------------------- Análise (G1)
export function analysisPrompt(input: { nome: string; radar: Record<string, unknown> | null; material: string; foco: string }) {
  const radar = input.radar
    ? `Linha do radar: oferta "${s(input.radar.oferta, 200)}", anunciante "${s(input.radar.anunciante, 200)}", ${Number(input.radar.anuncios_ativos) || 0} anúncios ativos em ${s(input.radar.ultima_data, 10)}${input.radar.variacao != null ? ` (variação ${input.radar.variacao} desde a mineração anterior)` : ""}. Link: ${s(input.radar.link_ad_library, 300)}.`
    : "Sem linha do radar (oferta criada do zero).";
  return {
    system: `Você é o analista de ofertas low ticket do método Low Ticket OS. Sua tarefa é desmontar uma oferta de referência que está anunciando no Meta Ads: mecanismo, avatar, dor, promessa, funil e preço, e dizer se há evidência suficiente para modelar (portão G1).\n\n${RULES}`,
    user: `${radar}

MATERIAL DA OFERTA DE REFERÊNCIA (colado pelo cliente: textos dos anúncios, da página, do checkout, anotações):
"""
${input.material || "(nenhum material colado; trabalhe só com a linha do radar e diga o que falta)"}
"""
${input.foco ? `\nO cliente quer atenção especial em: ${input.foco}` : ""}

Devolva JSON:
{
  "resumo": "2 a 3 frases",
  "promessa": {"texto": "", "evidencia": "VISTO|INFERIDO|FALTA DADO"},
  "mecanismo": {"texto": "", "evidencia": ""},
  "avatar": {"texto": "", "evidencia": ""},
  "dor": {"texto": "", "evidencia": ""},
  "funil": {"pagina": "", "preco": "", "bump": "", "upsell": "", "evidencia": ""},
  "fatos": [{"texto": "", "evidencia": "VISTO"}],
  "angulos": ["ângulos de comunicação que o anunciante usa"],
  "hipoteses": [{"texto": "por que achamos que vende", "como_testar": ""}],
  "lacunas": ["o que ainda precisa ser levantado"],
  "riscos": ["riscos de compliance ou de copiar em vez de modelar"],
  "g1": {"evidencia_suficiente": true, "motivo": ""},
  "confianca": 0
}`,
  };
}

export function cleanAnalysis(raw: unknown) {
  const r = (raw ?? {}) as Record<string, unknown>;
  const f = (r.funil ?? {}) as Record<string, unknown>;
  const g1 = (r.g1 ?? {}) as Record<string, unknown>;
  return {
    resumo: s(r.resumo, 1200),
    promessa: claim(r.promessa), mecanismo: claim(r.mecanismo), avatar: claim(r.avatar), dor: claim(r.dor),
    funil: { pagina: s(f.pagina, 500), preco: s(f.preco, 200), bump: s(f.bump, 300), upsell: s(f.upsell, 300), evidencia: ev(f.evidencia) },
    fatos: arr(r.fatos, 12).map(claim).filter((c) => c.texto),
    angulos: arr(r.angulos, 8).map((a) => s(a, 300)).filter(Boolean),
    hipoteses: arr(r.hipoteses, 8).map((h) => ({ texto: s((h as Record<string, unknown>)?.texto, 500), como_testar: s((h as Record<string, unknown>)?.como_testar, 500) })).filter((h) => h.texto),
    lacunas: arr(r.lacunas, 8).map((a) => s(a, 300)).filter(Boolean),
    riscos: arr(r.riscos, 6).map((a) => s(a, 300)).filter(Boolean),
    g1: { evidencia_suficiente: g1.evidencia_suficiente === true, motivo: s(g1.motivo, 600) },
    confianca: pct(r.confianca),
  };
}

// ---------------------------------------------------------------------------- Modelagem (G2)
export function buildPrompt(input: { analysis: Record<string, unknown> | null; instrucoes: string }) {
  return {
    system: `Você é o estrategista de ofertas low ticket do método Low Ticket OS. Monte a oferta PRÓPRIA do cliente a partir do DNA dele e da análise da oferta de referência: promessa, mecanismo, bônus, order bump, upsell, preço e ângulos. Depois passe a oferta pelo Offer Gate (G2): reprova promessa genérica, mecanismo fraco, avatar indefinido, alegação sem prova e risco de compliance. Seja duro: é melhor reprovar agora do que perder verba.\n\n${RULES}`,
    user: `${input.analysis ? `ANÁLISE DA OFERTA DE REFERÊNCIA (já feita):\n${JSON.stringify(input.analysis).slice(0, 8000)}` : "Sem análise de referência: a oferta foi criada do zero."}
${input.instrucoes ? `\nPedido do cliente: ${input.instrucoes}` : ""}

Devolva JSON:
{
  "produto": "", "promessa": "", "mecanismo": "", "avatar": "", "dor": "", "desejo": "",
  "bonus": [{"nome": "", "entrega": ""}],
  "bump": {"oferta": "", "preco_sugerido": 0},
  "upsell": {"oferta": "", "preco_sugerido": 0},
  "preco_sugerido": 0,
  "angulos": [{"titulo": "", "gancho": "", "consciencia": "inconsciente|problema|solucao|produto|mais_consciente"}],
  "offer_gate": [{"criterio": "promessa|mecanismo|avatar|prova|compliance", "ok": true, "motivo": ""}],
  "inserir": ["provas que o cliente precisa juntar, no formato [INSERIR ...]"],
  "confianca": 0
}`,
  };
}

const CRITERIA = ["promessa", "mecanismo", "avatar", "prova", "compliance"] as const;
const money = (v: unknown) => {
  const n = Math.round(Number(v) * 100) / 100;
  return Number.isFinite(n) && n > 0 && n < 10000 ? n : null;
};

export function cleanBuild(raw: unknown) {
  const r = (raw ?? {}) as Record<string, unknown>;
  const gate = arr(r.offer_gate, 10).map((g) => {
    const x = (g ?? {}) as Record<string, unknown>;
    return { criterio: s(x.criterio, 20), ok: x.ok === true, motivo: s(x.motivo, 400) };
  });
  const sub = (v: unknown) => { const x = (v ?? {}) as Record<string, unknown>; return { oferta: s(x.oferta, 400), preco_sugerido: money(x.preco_sugerido) }; };
  return {
    produto: s(r.produto, 300), promessa: s(r.promessa, 600), mecanismo: s(r.mecanismo, 800), avatar: s(r.avatar, 600),
    dor: s(r.dor, 600), desejo: s(r.desejo, 600),
    bonus: arr(r.bonus, 5).map((b) => { const x = (b ?? {}) as Record<string, unknown>; return { nome: s(x.nome, 120), entrega: s(x.entrega, 300) }; }).filter((b) => b.nome),
    bump: sub(r.bump), upsell: sub(r.upsell), preco_sugerido: money(r.preco_sugerido),
    angulos: arr(r.angulos, 6).map((a) => { const x = (a ?? {}) as Record<string, unknown>; return { titulo: s(x.titulo, 160), gancho: s(x.gancho, 300), consciencia: s(x.consciencia, 20) }; }).filter((a) => a.titulo),
    // Sempre os 5 critérios, na ordem; o que a IA não avaliou conta como reprovado
    offer_gate: CRITERIA.map((c) => gate.find((g) => g.criterio === c) ?? { criterio: c, ok: false, motivo: "Não avaliado." }),
    inserir: arr(r.inserir, 8).map((a) => s(a, 300)).filter(Boolean),
    confianca: pct(r.confianca),
  };
}

// ---------------------------------------------------------------------------- Consultor (G4)
export const DECISIONS = ["continuar", "matar", "escalar", "coletar_dados"] as const;
export type Decision = (typeof DECISIONS)[number];

export function advisePrompt(input: { fatos: string[]; porAnuncio: string[]; params: string; hipoteses: string[]; experimento: string }) {
  return {
    system: `Você é o consultor de tráfego do método Low Ticket OS. Recebe números já calculados pelo código (não recalcule nem invente número) e responde DECISÃO / MOTIVO / AÇÃO / CONFIANÇA, mais a pergunta obrigatória "por que NÃO escalar?". Decisões possíveis: continuar, matar, escalar, coletar_dados. Com confiança abaixo de 50%, a decisão é coletar_dados.\n\n${RULES}`,
    user: `TESTE: ${input.experimento}

FATOS (calculados pelo código):
${input.fatos.map((f) => `- ${f}`).join("\n")}

POR ANÚNCIO (maior gasto primeiro):
${input.porAnuncio.join("\n") || "- (sem quebra por anúncio)"}

PARÂMETROS DA OFERTA: ${input.params}

HIPÓTESES EM ABERTO:
${input.hipoteses.join("\n") || "- (nenhuma registrada)"}

Devolva JSON:
{
  "decisao": "continuar|matar|escalar|coletar_dados",
  "motivo": "por que, citando os números",
  "acao": "o que fazer nos próximos 3 dias, em passos",
  "confianca": 0,
  "por_que_nao": "por que NÃO escalar (ou por que não matar, se a decisão for matar)",
  "fatos": ["fatos que pesaram"],
  "hipoteses": [{"texto": "", "como_testar": ""}]
}`,
  };
}

export function cleanAdvice(raw: unknown) {
  const r = (raw ?? {}) as Record<string, unknown>;
  const d = s(r.decisao, 20).toLowerCase().replace(/\s+/g, "_") as Decision;
  const confianca = pct(r.confianca);
  return {
    // Abaixo de 50% de confiança, só coletar mais dados (seção 5)
    decisao: confianca < 50 ? "coletar_dados" as Decision : DECISIONS.includes(d) ? d : "coletar_dados" as Decision,
    motivo: s(r.motivo, 3000), acao: s(r.acao, 1800), confianca, por_que_nao: s(r.por_que_nao, 1800),
    fatos: arr(r.fatos, 10).map((f) => s(f, 300)).filter(Boolean),
    hipoteses: arr(r.hipoteses, 6).map((h) => ({ texto: s((h as Record<string, unknown>)?.texto, 400), como_testar: s((h as Record<string, unknown>)?.como_testar, 400) })).filter((h) => h.texto),
  };
}

export type Analysis = ReturnType<typeof cleanAnalysis>;
export type OfferBuild = ReturnType<typeof cleanBuild>;
export type Advice = ReturnType<typeof cleanAdvice>;
