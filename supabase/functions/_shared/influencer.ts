// Influencer IA (Fase 7): "DNA do Avatar" e prompts das fotos com rosto consistente.

export interface Identity {
  name: string;
  niche: string;
  bio: string;
  age: number | null;
  gender: string;
  appearance: string;
  mode: string; // upload | describe | combine
}

export function cleanIdentity(raw: Record<string, unknown>): Identity {
  const s = (k: string, max: number) => String(raw[k] ?? "").trim().slice(0, max);
  const age = Number(raw.age);
  return {
    name: s("name", 60),
    niche: s("niche", 60),
    bio: s("bio", 500),
    age: Number.isFinite(age) && age >= 18 && age <= 90 ? Math.round(age) : null,
    gender: s("gender", 30),
    appearance: s("appearance", 2000),
    mode: ["upload", "describe", "combine"].includes(s("mode", 20)) ? s("mode", 20) : "describe",
  };
}

export const DNA_SYSTEM = `Você cria o "DNA do Avatar" de um influencer virtual: uma descrição física precisa e estável que será usada em todas as fotos e vídeos para manter SEMPRE a mesma pessoa.
O avatar é sempre um ADULTO (18+). Se houver fotos de referência, descreva fielmente a pessoa das fotos (ou a combinação pedida); senão, invente uma aparência coerente com o perfil.
Responda SOMENTE com JSON no formato:
{"idade":"ex.: 27 anos","genero":"...","etnia":"...","pele":"tom e textura","rosto":"formato, maçãs, mandíbula, nariz, boca","olhos":"cor e formato","cabelo":"cor, comprimento, textura, corte","corpo":"altura aparente e biotipo","tracos_marcantes":["pinta, sardas, covinhas..."],"estilo":"estilo de roupa e vibe","descricao_visual":"um parágrafo em inglês, muito específico, descrevendo o rosto e o corpo para um gerador de imagens"}`;

export function dnaUser(i: Identity, refCount: number) {
  return [
    `Nome: ${i.name}`,
    i.niche ? `Nicho: ${i.niche}` : "",
    i.bio ? `Bio: ${i.bio}` : "",
    i.age ? `Idade: ${i.age}` : "",
    i.gender ? `Gênero: ${i.gender}` : "",
    i.appearance ? `Aparência desejada: ${i.appearance}` : "",
    refCount ? (i.mode === "combine" ? `Há ${refCount} fotos anexadas: combine os traços como pedido na aparência para criar UM rosto único.` : "Use a pessoa da foto anexada como base.") : "Sem fotos: crie a aparência a partir do texto.",
  ].filter(Boolean).join("\n");
}

export const SHOT_TYPES: Record<string, { label: string; prompt: string; aspect: "4:5" | "9:16" | "1:1" }> = {
  rosto: { label: "Rosto", prompt: "retrato close-up do rosto e ombros, olhando para a câmera, expressão natural", aspect: "4:5" },
  corpo: { label: "Corpo inteiro", prompt: "foto de corpo inteiro, em pé, pose natural, roupa completa visível", aspect: "9:16" },
  cenario: { label: "Cenário", prompt: "foto em um cenário interessante ligado ao nicho, pessoa em plano médio", aspect: "4:5" },
  produto: { label: "Com produto", prompt: "segurando e mostrando um produto para a câmera, estilo review de influencer", aspect: "4:5" },
  lifestyle: { label: "Lifestyle", prompt: "momento espontâneo do dia a dia (café, rua, casa, academia, viagem), estilo foto de Instagram", aspect: "4:5" },
};

export const STYLES: Record<string, string> = {
  natural: "luz natural suave, pele real com textura, sem maquiagem pesada, cores naturais",
  casual: "roupa casual moderna, clima descontraído, luz do dia",
  profissional: "visual profissional, roupa social elegante, fundo limpo",
  fitness: "roupa esportiva, academia ou ar livre, energia",
  glamour: "produção de moda, maquiagem marcada, luz de estúdio",
};

export function photoPrompt(dna: Record<string, unknown>, opts: { tag: string; style: string; instructions: string; hasRefs: boolean; hasProduct: boolean; niche: string }) {
  const shot = SHOT_TYPES[opts.tag] ?? SHOT_TYPES.rosto;
  return [
    `Foto ultra-realista, como tirada por um fotógrafo profissional ou um bom smartphone, de: ${String(dna.descricao_visual ?? "")}.`,
    `Traços fixos da pessoa (manter exatamente): idade ${dna.idade ?? ""}, ${dna.etnia ?? ""}, pele ${dna.pele ?? ""}, rosto ${dna.rosto ?? ""}, olhos ${dna.olhos ?? ""}, cabelo ${dna.cabelo ?? ""}, corpo ${dna.corpo ?? ""}, traços marcantes: ${Array.isArray(dna.tracos_marcantes) ? dna.tracos_marcantes.join(", ") : ""}.`,
    opts.hasRefs ? "As imagens anexadas mostram ESTA MESMA PESSOA: mantenha o rosto idêntico (formato, olhos, nariz, boca, sobrancelhas, cabelo e tom de pele). Não crie outra pessoa." : "",
    `Tipo de foto: ${shot.prompt}.`,
    opts.niche ? `Contexto do nicho: ${opts.niche}.` : "",
    `Estilo: ${STYLES[opts.style] ?? STYLES.natural}.`,
    opts.hasProduct ? "O produto da última imagem anexada deve aparecer na mão da pessoa, fiel ao original." : "",
    opts.instructions ? `Pedido do cliente: ${opts.instructions}.` : "",
    "Pessoa adulta, roupas adequadas, sem texto, sem logotipo, sem marca d'água, mãos e dedos anatomicamente corretos.",
  ].filter(Boolean).join("\n");
}
