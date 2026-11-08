# Lança (hubia) — guia para o Claude Code

O documento-mãe é o **"Plano — Lança + Low Ticket OS"** (PDF do Giovanni, seções 1 a 14). Leia-o inteiro antes de
qualquer fase; quando este arquivo resumir algo, vale o texto do plano. Se duas seções parecerem se contradizer,
pergunte antes de decidir. Depois leia `README.md` e `docs/PLANO-E-PROXIMOS-PASSOS.md`.

## O produto
SaaS para quem vende low ticket com Meta Ads: radar de ofertas (CSV subido pelo admin 2x por semana, segunda e
quinta), a oferta do cliente no centro (fases e portões G1–G5), as 9 ferramentas de IA com o DNA da oferta,
resultados com métricas calculadas em código, consultor (continuar / matar / escalar) e aprendizados.

## Interface: só o plano novo
A interface antiga (roxo/azul, Inter/Sora, cards iguais, gradiente no texto) **não é referência para nada**.
Toda tela, componente, token e animação segue as seções 12 e 13 do plano: direção "instrumento de precisão",
grafite `#0E0E0C`, papel `#F1EFE9`, um destaque laranja de sinal `#FF4D1A` usado com significado,
títulos em Cabinet Grotesk, corpo em IBM Plex Sans, números em JetBrains Mono (algarismos tabulares),
escala 13 · 16 · 20 · 25 · 31 · 39 · 49 · 61, raios por função, movimento de 120–200 ms na interface.
Critérios de aceite: orçamento de performance (12.6), acessibilidade (12.7) e checklist anti "cara de IA" (12.9).
Tudo continua white label: cores e fontes vêm da tabela `branding` (padrões de fábrica = identidade nova).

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
