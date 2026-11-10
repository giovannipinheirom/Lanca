# Lança (hubia) — guia para o Claude Code

O documento-mãe é o **"Plano — Lança + Low Ticket OS"** (PDF do Giovanni, seções 1 a 14). Leia-o inteiro antes de
qualquer fase; quando este arquivo resumir algo, vale o texto do plano. Se duas seções parecerem se contradizer,
pergunte antes de decidir. Depois leia `README.md` e `docs/PLANO-E-PROXIMOS-PASSOS.md`.

## O produto
SaaS para quem vende low ticket com Meta Ads: radar de ofertas (CSV subido pelo admin 2x por semana, segunda e
quinta), a oferta do cliente no centro (fases e portões G1–G5), as 9 ferramentas de IA com o DNA da oferta,
resultados com métricas calculadas em código, consultor (continuar / matar / escalar) e aprendizados.

## Interface: padrão Apple (decisão do Giovanni em 10/11/2026)
A direção de arte das seções 12.2 e 13 do plano ("instrumento de precisão", grafite/papel, laranja `#FF4D1A`,
Cabinet Grotesk, IBM Plex, JetBrains Mono) **foi substituída**: a interface inteira segue a linguagem visual da
Apple (apple.com, iOS, macOS), o mais perto possível. As interfaces anteriores não são referência para nada.
- Cores: fundo `#F5F5F7`, superfícies brancas, texto `#1D1D1F`, secundário `#6E6E73`, linhas `#D2D2D7`; no escuro,
  preto, `#1C1C1E` e `#F5F5F7`. Uma só cor de ação: azul `#0071E3` (links `#0066CC` / `#2997FF`). Verde, vermelho e
  laranja do sistema só para estado.
- Tipografia: fonte do sistema (San Francisco) nos aparelhos Apple e Inter (hospedada no app) nos outros; títulos
  em peso 600 com entrelinha e espaçamento apertados; números na mesma família, com algarismos tabulares
  (`font-mono`/`tabular`). Monoespaçada (`font-code`) só em código. Escala 12 · 14 · 17 · 19 · 21 · 24 · 28 · 40 ·
  48 · 64 · 80. Sem rótulos em maiúsculas.
- Forma: botões e etiquetas em cápsula, controles de 10 px, painéis de 18 px, blocos da landing de 28 px; painéis
  sem moldura pesada (superfície branca sobre o cinza, sombra mínima).
- Materiais: barras, menus e a paleta de comandos translúcidos com desfoque (`.glass`, `.glass-bar`), opacos com
  `prefers-reduced-transparency`.
- Componentes (`src/components/ui.tsx`): seletor segmentado no lugar de abas, interruptor do iOS, folha que sobe de
  baixo no celular, menu lateral no estilo do macOS, campo de busca cinza.
- Movimento: curva `cubic-bezier(0.28, 0.11, 0.32, 1)`, 200–300 ms; o botão encolhe ao toque.
- Landing: formato de página de produto (barra fina translúcida, títulos grandes centrados, seções alternando
  branco e cinza, botão azul + link azul com seta).
- Limite: nada de logo, ícones, imagens ou nomes de produtos da Apple, e a fonte San Francisco não é distribuída
  (só é usada quando já está no aparelho).
Continuam valendo do plano: orçamento de performance (12.6), acessibilidade (12.7) e o que não é visual. Tudo
continua white label: cores e fontes vêm da tabela `branding` (padrões de fábrica = identidade acima, migração 0023).

## Comandos
```
npm install
npm run dev              # sem .env roda em modo demonstração (localStorage)
npm run build            # tsc -b && vite build
npm run lint
npm run test:sql         # migrações + regras de acesso e créditos no PGlite
npm run check:functions  # deno check em todas as Edge Functions
```

## Regras de arquitetura (seção 14.3)
1. Toda operação nova entra em `src/lib/backend/types.ts` e é implementada em `supabase.ts` **e** `local.ts`.
   O app precisa funcionar inteiro sem `.env`.
2. Prompts e chaves só no servidor.
3. Toda ação de IA passa por `start_generation` e pelo executor de `_shared/runner.ts` (cobrar, gerar, salvar,
   estornar). Ações novas entram como registros em `tools`.
4. RLS sempre com teste em `supabase/tests/sql.test.mjs`.
5. Migrações só para frente, a partir da última existente; atualizar `supabase/SETUP-COMPLETO.sql`. Ao mudar um
   padrão, alterar só linhas que ainda estão no padrão de fábrica.
6. White label: nenhuma cor, fonte ou nome fixo no código.
7. Downloads no servidor só de endereços permitidos (`fetchAllowedImage`).
8. Webhooks idempotentes.
9. Métricas e economia em funções puras testadas; a IA nunca inventa número.
10. Regras do OS: etiquetas de evidência, nada de prova inventada (`[INSERIR ...]`), modelar mecanismo, nunca copiar.
11. Interface em português do Brasil.

## Nunca sem confirmação explícita do Giovanni (seção 14.4)
Migração no banco de produção, publicar Edge Function, mudar secrets, push na `main`, gastar créditos de IA reais,
Stripe em modo live, DNS/domínio, commitar `.env`/chaves/dados de clientes, scraper da Biblioteca de Anúncios no
app, apagar dados. Trabalho novo vai num branch por fase (`fase-f1-radar`, por exemplo).

## Pronto = (seção 14.9)
build, lint, test:sql e check:functions passando; testes novos para cada regra de banco e função pura; funciona
em demonstração e real, no celular, nos temas claro e escuro, com `prefers-reduced-motion`; dentro do orçamento
de performance; `docs/PLANO-E-PROXIMOS-PASSOS.md` atualizado; commit em português no branch da fase.
