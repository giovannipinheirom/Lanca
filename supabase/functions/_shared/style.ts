// Contra a saída genérica (estudo de caso de 11/11/2026: 8 de 10 perdem a confiança com texto "com cara de
// promessa pronta"). Entra em todos os prompts de texto: copy, página, carrossel e no contexto da oferta.
// A lista de frases prontas é a mesma que o app destaca no resultado (src/lib/genericity.ts).

export const ANTI_GENERIC = `ESCRITA SEM CARA DE IA (obrigatório)
- Escreva como o avatar fala, em português do Brasil do dia a dia: frases curtas, palavras concretas, nada de linguagem de palestra.
- Cada frase precisa ter um detalhe específico desta oferta (situação, objeto, número que está no briefing, cena do dia a dia do avatar). Se a frase serviria para qualquer produto, reescreva.
- Proibido: "transforme sua vida", "descubra o segredo", "o segredo que ninguém te conta", "revolucionário", "incrível", "jornada", "desbloqueie", "potencialize", "eleve", "mude de vida", "resultados garantidos", "o melhor do mercado", "não perca essa oportunidade", "chegou a hora", "sem esforço", "método infalível", "mergulhe".
- Sem exagero que o produto não sustenta e sem promessa de renda ou de cura. Nada de prova, número, depoimento ou selo que não esteja no briefing: o que faltar fica [INSERIR ...].
- Se houver "Voz do autor" no contexto, siga o jeito de escrever dela (ritmo, vocabulário, pontuação), sem copiar as frases.`;
