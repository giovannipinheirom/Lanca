// Respostas simuladas das ações de IA no modo demonstração (sem IA). Seguem o mesmo formato das Edge Functions
// (cleanAnalysis, cleanBuild, cleanAdvice) e só usam o que existe na oferta: nada de número inventado.
import type { Advice, Analysis, KnowledgeDoc, Offer, OfferBuild } from "../types";
import type { Metrics } from "../economics";

const or = (v: string | undefined, fallback: string) => (v && v.trim() ? v.trim() : fallback);

export function mockAnalysis(o: Offer, material: string): Analysis {
  const r = o.radar_ref;
  const hasMaterial = material.trim().length >= 40;
  const fatos: Analysis["fatos"] = [];
  if (r) {
    fatos.push({ texto: `${r.anuncios_ativos} anúncios ativos na Biblioteca em ${r.ultima_data}`, evidencia: "VISTO" });
    if (r.variacao != null) fatos.push({ texto: `Variação de ${r.variacao > 0 ? "+" : ""}${r.variacao} desde a mineração anterior`, evidencia: "VISTO" });
    if (r.nicho) fatos.push({ texto: `Nicho: ${r.nicho}`, evidencia: "VISTO" });
  }
  if (hasMaterial) fatos.push({ texto: `Material colado com ${material.trim().length} caracteres (simulação: a IA leria este texto)`, evidencia: "VISTO" });
  const suficiente = !!r && r.anuncios_ativos >= 20 && hasMaterial;
  return {
    resumo: `Simulação do modo demonstração. ${r ? `"${r.oferta}" (${r.anunciante}) tem ${r.anuncios_ativos} anúncios ativos.` : "Oferta sem linha do radar."} Com a IA ligada, aqui vem o desmonte do mecanismo, avatar, dor, funil e preço a partir do material colado.`,
    promessa: { texto: hasMaterial ? "Promessa extraída do material colado" : "Não dá para saber sem o material da página", evidencia: hasMaterial ? "INFERIDO" : "FALTA DADO" },
    mecanismo: { texto: "Não dá para saber sem a página de vendas", evidencia: "FALTA DADO" },
    avatar: { texto: or(o.dna.avatar, "A definir a partir dos anúncios"), evidencia: o.dna.avatar ? "VISTO" : "FALTA DADO" },
    dor: { texto: or(o.dna.dor, "A definir a partir dos anúncios"), evidencia: o.dna.dor ? "VISTO" : "FALTA DADO" },
    funil: { pagina: "", preco: "", bump: "", upsell: "", evidencia: "FALTA DADO" },
    fatos,
    angulos: [],
    hipoteses: r ? [{ texto: "O volume de anúncios indica que a oferta paga o tráfego", como_testar: "Ver se os mesmos criativos seguem ativos na próxima mineração" }] : [],
    lacunas: ["Abrir a página e o checkout: preço, bump e upsell", "Copiar os textos dos 3 anúncios mais antigos"],
    riscos: ["Modelar o mecanismo, nunca copiar texto ou imagem do anunciante"],
    g1: { evidencia_suficiente: suficiente, motivo: suficiente ? "Anúncios contínuos e material para desmontar." : "Falta o material do funil (página e checkout) para fechar a análise." },
    confianca: suficiente ? 60 : 35,
  };
}

export function mockBuild(o: Offer): OfferBuild {
  const d = o.dna;
  const gate = (criterio: string, ok: boolean, motivo: string) => ({ criterio, ok, motivo });
  return {
    produto: or(d.produto, "[INSERIR o formato do produto]"),
    promessa: or(d.promessa, "[INSERIR a promessa específica: resultado + prazo ou situação]"),
    mecanismo: or(d.mecanismo, "[INSERIR por que funciona e por que é diferente]"),
    avatar: or(d.avatar, "[INSERIR quem é, onde está, o que já tentou]"),
    dor: or(d.dor, "[INSERIR a dor com as palavras do avatar]"),
    desejo: or(d.desejo, "[INSERIR como fica a vida depois]"),
    bonus: [],
    bump: { oferta: "[INSERIR o complemento natural do produto]", preco_sugerido: null },
    upsell: { oferta: "[INSERIR o próximo passo do avatar]", preco_sugerido: null },
    preco_sugerido: o.economics.preco ?? null,
    angulos: d.angulo ? [{ titulo: d.angulo, gancho: "[INSERIR o gancho dos 3 primeiros segundos]", consciencia: d.consciencia ?? "" }] : [],
    offer_gate: [
      gate("promessa", !!d.promessa && d.promessa.length > 30, d.promessa ? "Confira se tem resultado e prazo." : "Promessa vazia."),
      gate("mecanismo", !!d.mecanismo, d.mecanismo ? "Mecanismo descrito." : "Sem mecanismo."),
      gate("avatar", !!d.avatar, d.avatar ? "Avatar descrito." : "Avatar indefinido."),
      gate("prova", !!d.provas, d.provas ? "Há provas listadas." : "Nenhuma prova real listada: use [INSERIR ...]."),
      gate("compliance", true, "Simulação: a IA confere promessa de saúde, renda e antes/depois."),
    ],
    inserir: d.provas ? [] : ["[INSERIR prints de resultado de quem já usou, com autorização]"],
    confianca: 40,
  };
}

export function mockAdvice(m: Metrics, ads: (Metrics & { anuncio: string })[]): Advice {
  const top = ads[0]?.anuncio;
  const ganha = m.lucro != null && m.lucro > 0 && m.cpa != null && m.cpa_alvo != null && m.cpa <= m.cpa_alvo;
  const empata = m.cpa != null && m.cpa_equilibrio != null && m.cpa <= m.cpa_equilibrio;
  const decisao = ganha ? "escalar" : empata ? "continuar" : "matar";
  const confianca = ganha ? 70 : empata ? 60 : 65;
  return {
    decisao,
    motivo: ganha
      ? `CPA de R$ ${m.cpa!.toFixed(2)} abaixo do alvo de R$ ${m.cpa_alvo!.toFixed(2)}, com lucro de R$ ${m.lucro!.toFixed(2)} no teste. (Simulação do modo demonstração.)`
      : empata
        ? `CPA de R$ ${m.cpa!.toFixed(2)} entre o alvo e o equilíbrio (R$ ${m.cpa_equilibrio!.toFixed(2)}): paga o tráfego, mas sem margem. (Simulação.)`
        : `Com R$ ${m.gasto.toFixed(2)} gastos, o CPA ${m.cpa == null ? "não existe (nenhuma venda)" : `de R$ ${m.cpa.toFixed(2)}`} passa do equilíbrio de R$ ${(m.cpa_equilibrio ?? 0).toFixed(2)}. (Simulação.)`,
    acao: ganha
      ? `Subir o orçamento 20% ao dia no conjunto que vende${top ? ` (anúncio de maior gasto: ${top})` : ""} e testar 2 ganchos novos no mesmo ângulo.`
      : empata
        ? "Manter o orçamento, trocar os criativos de CTR mais baixo e testar um bump mais forte para subir o ticket."
        : "Pausar o teste, registrar o pós-mortem e voltar à Modelagem com outro ângulo ou outra promessa.",
    confianca,
    por_que_nao: ganha ? "Poucas vendas ainda: a margem pode cair quando o público esquentar acabar." : "O CPA ainda não deixa margem para escalar.",
    fatos: [],
    hipoteses: [{ texto: "O ticket médio sobe com um bump mais alinhado", como_testar: "Trocar o bump por 3 dias e comparar o ticket médio" }],
  };
}

// Mesmos textos iniciais da migração 0017 (editáveis em Administração > Base de conhecimento)
export function seedKnowledge(): KnowledgeDoc[] {
  const at = new Date().toISOString();
  return [
    {
      key: "regras-os", titulo: "Regras do método (valem para tudo)", ativo: true, sort: 1, updated_at: at,
      conteudo: "- Nunca inventar prova: depoimento, número de vendas, resultado de cliente, avaliação, urgência ou escassez que não exista. O que faltar fica como [INSERIR ...].\n- Separar sempre FATOS (o que está no material ou nos números), HIPÓTESES (o que achamos e como testar) e DECISÃO, com a CONFIANÇA em %.\n- Etiquetas de evidência em cada afirmação de análise: [VISTO] quando aparece no material, [INFERIDO] quando é dedução, [FALTA DADO] quando não dá para saber.\n- Modelar o mecanismo, nunca copiar texto, imagem ou marca de terceiros.\n- Sem promessa de faturamento, de cura ou garantida. Cuidado com saúde, renda, antes/depois e corpo (políticas da Meta).",
    },
    {
      key: "offer-gate", titulo: "Offer Gate (G2)", ativo: true, sort: 2, updated_at: at,
      conteudo: "Uma oferta própria só passa quando: a promessa é específica (resultado, prazo ou situação); o mecanismo explica por que funciona e é diferente do de referência; o avatar está definido (quem é, onde está, o que já tentou); nenhuma alegação vem sem prova; não há risco de compliance.",
    },
    {
      key: "low-ticket", titulo: "Low ticket no Meta Ads", ativo: true, sort: 3, updated_at: at,
      conteudo: "Oferta de entrada barata (R$ 10 a R$ 47), decisão por impulso, página curta, checkout com order bump e upsell. O lucro vem do ticket médio (bump + upsell), não do produto principal sozinho. O criativo carrega a venda: gancho nos 3 primeiros segundos, uma dor só, uma promessa só.",
    },
  ];
}
