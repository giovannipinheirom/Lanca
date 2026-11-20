# Hub IA — Plano completo e próximos passos

> Documento de passagem de bastão. Escrito em 22/10/2026, no fim da sessão em que as Fases 1, 2 e 3 foram
> construídas, o banco foi instalado no Supabase e o site foi publicado na Vercel.
>
> **Para continuar em outro computador com o Claude:** abra a pasta do projeto e diga
> *"leia docs/PLANO-E-PROXIMOS-PASSOS.md e docs/MAPA-DO-SISTEMA.md e vamos continuar do item X"*.

---

## Sumário

1. [O que é o projeto e de onde ele veio](#1-o-que-é-o-projeto-e-de-onde-ele-veio)
2. [Onde está cada coisa (contas, endereços, chaves)](#2-onde-está-cada-coisa-contas-endereços-chaves)
3. [Como preparar o computador novo](#3-como-preparar-o-computador-novo)
4. [Próximos passos imediatos, em ordem](#4-próximos-passos-imediatos-em-ordem)
5. [Estado de cada fase](#5-estado-de-cada-fase)
6. [Arquitetura e decisões técnicas](#6-arquitetura-e-decisões-técnicas)
7. [Regras de negócio implementadas](#7-regras-de-negócio-implementadas)
8. [Especificação completa das fases que faltam (4 a 8)](#8-especificação-completa-das-fases-que-faltam-4-a-8)
9. [Pendências, riscos e cuidados conhecidos](#9-pendências-riscos-e-cuidados-conhecidos)
10. [Como testar](#10-como-testar)
11. [Histórico das sessões e decisões tomadas](#11-histórico-das-sessões-e-decisões-tomadas)

---

## 1. O que é o projeto e de onde ele veio

**Hub IA** é um SaaS white label de geração de conteúdo com IA para quem vende no digital. Um painel único com
9 ferramentas: **Criativos, Carrosséis, Vídeos, Thumbnails, Páginas, Copies (Robô de Copy), Influencer IA,
Fotos Pro e Slides**. O dono da plataforma vende assinaturas e ferramentas avulsas.

**Origem:** é uma recriação da plataforma **FlowSell**, vendida como operação white label pela "**Alta Forja**"
(página de vendas em `segredo.lucaszold.com`, apresentada por Lucas Melo/"Lucas Zold"; aparecem também
"Guilherme Cruz"/guilhermerod.cruz como usuário logado). **O produtor autorizou a cópia.** O usuário não tinha
acesso à plataforma, só a 4 vídeos de demonstração (gravações de tela) e às informações da página de vendas.

**Material de referência (NÃO está no GitHub, porque é conteúdo de terceiros e mostra pessoas reais):**
- `docs/telas/` — 42 mosaicos de capturas de tela dos 4 vídeos (video1-parte1..5, video2-parte01..22,
  video3-parte01..14, video4).
- `docs/transcricoes/` — transcrição automática (Whisper) dos 4 vídeos.
- Os vídeos originais e o histórico da 1ª conversa estão no zip
  `C:\Users\isa19\Downloads\videos novo sistema-20261022T181153Z-1-001.zip` (contém `MAPA-DO-SISTEMA.md`,
  `transcricoes/`, os 4 `.mp4` e `historico-conversa.zip`).
- **Para levar ao computador novo:** copie as pastas `docs/telas` e `docs/transcricoes` (e o zip, se quiser)
  por pendrive/Drive e coloque no mesmo lugar dentro do projeto. Elas são ignoradas pelo Git de propósito.

**Documento-mãe da especificação:** [`docs/MAPA-DO-SISTEMA.md`](MAPA-DO-SISTEMA.md) — levantamento tela a tela
(seções 1 a 8 da 1ª sessão) + seção 9 "Complemento" com detalhes encontrados na revisão das 42 capturas.

**Modelo de negócio (como no vídeo):**
| Plano | Preço | Como funciona |
|---|---|---|
| Básico | R$ 47/mês (riscado R$ 149) | Uso ilimitado; o cliente conecta a **própria chave de API** (BYOK: Google/OpenAI) |
| Premium | R$ 147/mês ("Mais popular") | Sem precisar de API; vem com **1.000 créditos iniciais**; o dono paga a API e revende créditos |
| Upsells | R$ 47 a R$ 97 cada | Cada ferramenta vendida separada (ex.: "Thumbs Virais", "Criativos Infinitos") |

Funil dentro da plataforma: quem compra só uma ferramenta vê as outras com **cadeado**; o admin libera
**1 ou 2 gerações grátis** de cada ferramenta bloqueada e depois aparece o **link de compra** dela.
Pagamentos por webhook (Hotmart, Kiwify, Ticto; nos vídeos também aparece **Doppus**) liberam acesso
automaticamente. A oferta da Alta Forja custava R$ 497 (ou 12x R$ 51,34) com 4 bônus: painel administrativo
(R$ 797), página de vendas white label (R$ 497), aulas de implementação e um 4º não visível.

---

## 2. Onde está cada coisa (contas, endereços, chaves)

| O quê | Onde |
|---|---|
| Código | GitHub **https://github.com/giovannipinheirom/hubia** (branch `main`). **Está PÚBLICO** — recomendado tornar privado em Settings > General > Danger Zone > Change visibility (a Vercel funciona com privado). |
| Site publicado | Vercel, projeto **lanca-nine** (antes hubia-sl4u) → **https://lanca-nine.vercel.app** (conectado ao Supabase, conferido no bundle em 22/10). |
| Projeto duplicado | Existe também um projeto Vercel chamado **hubia** ligado ao mesmo repositório. Pode ser apagado (Settings > Advanced > Delete Project). |
| Banco / login / arquivos / servidor | Supabase, projeto **hub-ia**, ref **`sqvomkvubducwswmimqz`** → URL **https://sqvomkvubducwswmimqz.supabase.co** (região **us-east-1**, conferido pela CLI em 22/10 — não é São Paulo). |
| Chave pública do Supabase | *publishable key* `sb_publishable_V9Fa9eCjRdyEFH8k6HT45Q_B4CVLRsd`. É pública por design (vai no navegador e já está no site publicado). **Nunca** colocar aqui a *secret key*/*service_role*. |
| Variáveis na Vercel | `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` cadastradas (Production/Preview/Development). Também existem variáveis criadas pela integração Vercel↔Supabase (`NEXT_PUBLIC_...`) que o app **não** usa (Vite só lê `VITE_`). |
| `.env` local | Não vai para o Git. No PC novo, crie a partir do `.env.example` com os 2 valores acima. |
| Senha do banco | Criada pelo usuário ao criar o projeto Supabase (guardada por ele). Não é necessária para publicar funções. |
| Pasta no PC antigo | `C:\Users\isa19\Desktop\hub-ia` |
| Pasta no PC atual (usuário "gipin") | `C:\Users\gipin\OneDrive\Desktop\hubia-main\hubia-main` — veio do zip e foi **ligada ao repositório** em 22/10 (`git init` + `origin` + `reset origin/main`). As Fases 4–8 estão no branch **`fases-4-a-8`** (enviar com `git push -u origin fases-4-a-8`, testar no Preview da Vercel e juntar no `main`). |
| Secrets das funções (cópia local) | `secrets.local` na raiz do projeto (fora do Git pelo `*.local`): `API_KEYS_SECRET`, `WEBHOOK_TOKEN`, `GOOGLE_API_KEY`. Guardar em local seguro — o `WEBHOOK_TOKEN` vai no endereço do webhook e o Supabase não mostra o valor depois. |

**Configurações já feitas no Supabase:**
- `supabase/SETUP-COMPLETO.sql` executado no SQL Editor (Fases 1–3). Conferido pela API: marca "Hub IA",
  9 ferramentas (Slides "em breve"), 3 planos, tabela `templates` com `description`/`likes`, e
  `grant_credits` negado para o público (correção de segurança ativa).
- Authentication > Email: **"Confirm email" DESLIGADO** (para testes). **Religar antes de vender.**
- Authentication > URL Configuration: Site URL = `https://lanca-nine.vercel.app`; Redirect URLs inclui
  `http://localhost:5173/**`.

**Feito em 22/10 (sessão 3):** conta admin criada pelo dono; as 7 Edge Functions publicadas
(`--use-api`, sem Docker); secrets `API_KEYS_SECRET`, `WEBHOOK_TOKEN` e `GOOGLE_API_KEY` cadastrados (a chave
Google foi validada: lista 60 modelos, incluindo todos os IDs usados em `_shared/ai.ts`). Teste sem login: as 6
funções respondem 401 "Não autenticado" e o webhook com token errado responde 401 "Token inválido".

**Google sem faturamento:** a chave Google funciona, mas **nenhum modelo de imagem tem cota grátis** (Nano
Banana 2/Pro/1 e `gemini-3.1-flash-lite-image` dão 429 "limit: 0"), e ativar o faturamento falhou com
**`OR_BACR2_59`** (erro do lado do Google, relatado por vários usuários em set–out/2026, sem solução pelo usuário;
caminhos: criar a conta em console.cloud.google.com/billing ou abrir chamado no Cloud Billing Support). O
Gemini 2.5 Pro/Flash **não existe mais para contas novas** → texto trocado para Gemini 3.8 Flash (grátis,
testado com JSON + imagem) e 3.1 Pro (precisa de faturamento). **Decisão: gerar imagens pela OpenAI** enquanto
o Google não libera.

**Atualização (mesma noite):** o dono enviou uma **nova chave Google, de um projeto com faturamento ativo**.
Cadastrada no Supabase e em `secrets.local`. Testada direto na API: Gemini 3.8 Flash ✅, Gemini 3.1 Pro ✅,
Nano Banana 2 gerou imagem em ~7 s ✅, Nano Banana Pro ✅. A OpenAI fica como opcional.

**Ainda NÃO feito no Supabase:** `OPENAI_API_KEY` e `YOUTUBE_API_KEY` não cadastradas; nenhum modelo (template)
cadastrado no banco real; nenhum produto de pagamento cadastrado; geração real de imagem não testada.
**A troca de modelos no front-end (`src/lib/catalog.ts`) não está na Vercel** até subir para o GitHub — o site
ainda mostra "Gemini 2.5" no seletor, mas funciona (o servidor não reconhece o ID antigo e usa o 3.8 Flash).

---

## 3. Como preparar o computador novo

1. Instale **Node.js 20 ou mais novo** (https://nodejs.org) e o **Git**.
2. Clone e instale:
   ```bash
   git clone https://github.com/giovannipinheirom/hubia.git
   cd hubia
   npm install
   ```
3. Crie o `.env` (copie de `.env.example`):
   ```
   VITE_SUPABASE_URL=https://sqvomkvubducwswmimqz.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_V9Fa9eCjRdyEFH8k6HT45Q_B4CVLRsd
   ```
   Sem o `.env`, o app roda em **modo demonstração** (dados só no navegador, imagens simuladas).
4. Rode: `npm run dev` → http://localhost:5173
5. Copie para dentro do projeto as pastas de referência `docs/telas` e `docs/transcricoes` (ver seção 1).
6. Se o PowerShell recusar o `npx` ("a execução de scripts foi desabilitada neste sistema"), use **`npx.cmd`** no
   lugar de `npx` em todos os comandos (ex.: `npx.cmd supabase@2.121.0 login`) — não precisa mudar a política.
7. Atenção a caminhos longos no Windows: a 1ª tentativa de projeto ficou numa pasta temporária com caminho de
   ~180 caracteres e o `npm install` não funcionaria (LongPathsEnabled = 0). Use uma pasta de caminho curto
   (ex.: Área de Trabalho).

Comandos úteis:
| Comando | Para quê |
|---|---|
| `npm run dev` | App local |
| `npm run build` | Compila (TypeScript + Vite) |
| `npm run lint` | ESLint (ignora `supabase/functions`) |
| `npm run test:sql` | Roda as 3 migrações num Postgres local (PGlite) e faz 29 verificações de acesso/créditos |
| `npm run check:functions` | Confere o TypeScript das 7 Edge Functions com Deno 2.9.3 |
| `npx supabase@2.121.0 login` | Login da CLI do Supabase (abre o navegador) |

---

## 4. Próximos passos imediatos, em ordem

> **Estado em 22/10/2026 (sessão 3):** 4.1, 4.2 e 4.3 (secrets obrigatórios) **feitos**. Próximo: **4.4**.

### 4.1 Criar a conta de administrador (FAZER PRIMEIRO) — ✅ feito
Abra https://lanca-nine.vercel.app (ou o localhost) → **Criar conta** com o e-mail do dono. A **primeira**
conta cadastrada vira **Administrador** (trigger `handle_new_user`). Confirme no rodapé do menu
("Administrador") e no item "Administração". Se alguém criar conta antes, corrija no SQL Editor:
`update profiles set role = 'admin' where email = 'SEU@EMAIL';`

### 4.2 Publicar as Edge Functions — ✅ feito
Sem Docker instalado, acrescente `--use-api` a cada `functions deploy` (empacota no servidor do Supabase).
```bash
npx supabase@2.121.0 login
npx supabase@2.121.0 functions deploy api-keys --project-ref sqvomkvubducwswmimqz
npx supabase@2.121.0 functions deploy generate-creative --project-ref sqvomkvubducwswmimqz
npx supabase@2.121.0 functions deploy copy-masters --project-ref sqvomkvubducwswmimqz
npx supabase@2.121.0 functions deploy generate-image --project-ref sqvomkvubducwswmimqz
npx supabase@2.121.0 functions deploy analyze-thumbnail --project-ref sqvomkvubducwswmimqz
npx supabase@2.121.0 functions deploy youtube-search --project-ref sqvomkvubducwswmimqz
npx supabase@2.121.0 functions deploy payment-webhook --project-ref sqvomkvubducwswmimqz --no-verify-jwt
```
(`payment-webhook` precisa de `--no-verify-jwt` porque Hotmart/Kiwify não mandam token do Supabase; ela
confere o próprio `WEBHOOK_TOKEN`. Não existe `supabase/config.toml` no projeto — foi removido de propósito;
o deploy usa `--project-ref`.) Confira em Supabase > Edge Functions que as 7 aparecem.

### 4.3 Cadastrar os secrets das funções — ✅ obrigatórios feitos (OpenAI e YouTube pendentes)
Supabase > **Edge Functions > Secrets** (ou Project Settings > Edge Functions), ou pela CLI a partir do
`secrets.local`: `npx.cmd supabase@2.121.0 secrets set --env-file secrets.local --project-ref sqvomkvubducwswmimqz`.

| Secret | Obrigatório? | Como obter |
|---|---|---|
| `API_KEYS_SECRET` | Sim | Texto aleatório de 32+ caracteres. Gere com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Cifra as chaves dos clientes (BYOK). **Não trocar depois que houver clientes** (as chaves salvas deixariam de abrir). |
| `WEBHOOK_TOKEN` | Sim (para pagamentos) | Outro texto aleatório (mesmo comando). Vai no endereço do webhook: `...?provider=hotmart&token=ESSE_VALOR`. |
| `GOOGLE_API_KEY` | Sim | Google AI Studio (https://aistudio.google.com/apikey). **A geração de imagem (Nano Banana) exige faturamento ativado** no projeto do Google. Contas novas do Google Cloud ganham US$ 300 de crédito (válidos ~90 dias), como citado no vídeo. |
| `OPENAI_API_KEY` | Opcional | https://platform.openai.com/api-keys. Para GPT Image 1/2 e GPT-5. A OpenAI pode exigir **verificação da organização** para usar os modelos GPT Image. |
| `YOUTUBE_API_KEY` | Opcional | Google Cloud > YouTube Data API v3 (gratuita até a cota diária). Só para a aba "Buscar YouTube" das Thumbnails. |
| `MODEL_NANO_BANANA_2`, `MODEL_NANO_BANANA_PRO`, `MODEL_NANO_BANANA_1`, `MODEL_GPT_IMAGE_2`, `MODEL_GPT_IMAGE_1`, `MODEL_GPT_5`, `MODEL_GEMINI_FLASH`, `MODEL_GEMINI_PRO` | Opcionais | Trocam o ID do modelo sem mexer no código (padrões em `supabase/functions/_shared/ai.ts`). |

`SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` são fornecidas automaticamente às funções pelo Supabase.

### 4.4 Testar a geração real (roteiro)
1. Logado como admin (admin não gasta créditos), abra **Criativos** → Criar do zero → escreva uma headline →
   Gerar 1. Deve sair uma imagem real em ~10–40 s e aparecer em "Ativos de Performance".
2. **5 Mestres da Copy**: público com 10+ caracteres → gerar 3 opções.
3. **Clonar**: envie uma imagem de referência e gere. **Editar** um resultado com um pedido em texto.
4. **Thumbnails**: cole um link do YouTube → deve aparecer o "DNA visual" (análise com Gemini 3.8 Flash) →
   gerar 2. Testar "Buscar YouTube" se `YOUTUBE_API_KEY` foi cadastrada.
5. **Fotos Pro**: envie 1–4 fotos, escolha um estilo (precisa cadastrar estilos antes — ver 4.5) e gere.
6. Crie uma **segunda conta** (cliente): plano Free → deve ter 2 gerações grátis em Criativos/Thumbnails/
   Copies/Fotos e 1 nas demais; a 3ª deve pausar o lote com o aviso de liberação.
7. No admin, mude esse cliente para **Premium** → ganha 1.000 créditos; cada criativo desconta 2.
8. Mude para **Básico** (BYOK) → sem chave cadastrada deve aparecer "Cadastre sua chave em Configurações";
   cadastre a chave Google em Configurações > Chaves de API (a função `api-keys` valida a chave no provedor
   antes de salvar) e gere de novo.
9. Force uma falha (ex.: modelo OpenAI sem `OPENAI_API_KEY`) e confirme no extrato que os créditos voltaram.
10. Webhook: cadastre um produto em Administração > Pagamentos (provedor "Outro") e teste com:
    ```bash
    curl -X POST "https://sqvomkvubducwswmimqz.supabase.co/functions/v1/payment-webhook?provider=outro&token=SEU_WEBHOOK_TOKEN" -H "Content-Type: application/json" -d "{\"event\":\"approved\",\"email\":\"teste@exemplo.com\",\"name\":\"Teste\",\"product_id\":\"ID_DO_PRODUTO\"}"
    ```
    Deve criar a conta (convite por e-mail), liberar o que o produto concede e aparecer em "Últimas
    notificações recebidas".

Erros das funções aparecem em Supabase > Edge Functions > (função) > **Logs**.

### 4.5 Cadastrar conteúdo no admin
- **Administração > Modelos**: escolha a ferramenta (Criativos / Fotos Pro) e envie as imagens dos modelos,
  com nome, categoria, descrição e "orientação para a IA". No banco real **não há nenhum modelo** (os 8
  criativos e 9 estilos de foto de exemplo existem só no modo demonstração). Use criativos que já venderam.
  Nomes de modelos vistos no vídeo: Cartas, Roubo ao Cofre, Foi Pego, Grafit Neon, Prisão, Cinema, Ataque do
  Gato, "Faça criativos com custo zero". Estilos de foto: Retrato corporativo, Empresário Brilhante,
  Corporativo Espontâneo, Retrato Editorial Intimista (+ profissões: médico, juiz, promotor, corretor, anos 80).
- **Administração > Ferramentas**: custo em créditos, gerações grátis, preço e **link de compra avulsa** de
  cada ferramenta (sem link o cadeado só mostra "Ver planos").
- **Administração > Planos**: links de checkout dos planos Básico/Premium.
- **Administração > Pagamentos**: produtos da Hotmart/Kiwify/Ticto → o que cada um libera; copie o endereço
  do webhook para a plataforma de pagamento.
- **Administração > Marca**: nome, logo, cores, fonte, frase e link de suporte (white label).
- **Administração > Treinamentos**: aulas (links YouTube/Vimeo).

### 4.6 Antes de vender
- Religar **Confirm email** no Supabase.
- Tornar o repositório privado.
- Configurar domínio próprio na Vercel e atualizar Site URL no Supabase.
- Configurar SMTP próprio no Supabase (o padrão tem limite baixo de e-mails por hora) — necessário para
  convites do webhook e recuperação de senha.
- Decidir preço do crédito com base no custo real por geração (ver 9).

### 4.7 Depois: Fase 4 em diante (seção 8)

---

## 5. Estado de cada fase

| Fase | Conteúdo | Estado |
|---|---|---|
| 1 | Base: login, layout, dashboard, biblioteca, planos/créditos, BYOK, admin, white label, pagamentos, treinamentos | **Pronta**, testada no navegador (demo) e banco testado (PGlite + Supabase real) |
| 2 | Criativos | **Pronta**, testada em demo; geração real ainda não testada |
| 3 | Thumbnails + Fotos Pro | **Pronta**, testada em demo; geração real ainda não testada |
| 4 | Copies (Robô de Copy) + chat do assistente do Dashboard | **Pronta** (22/10, sessão 3), testada em demo; prompts testados com o Gemini real; funções publicadas; tela ainda não está na Vercel |
| 5 | Páginas | **Pronta** (22/10, sessão 3), testada em demo; prompts testados com o Gemini real; migração 0004 aplicada no banco real; função publicada; tela ainda não está na Vercel |
| 6 | Carrosséis | **Pronta** (22/10, sessão 3), testada em demo (inclusive exportação PNG/ZIP); prompts testados com o Gemini real; migração 0005 aplicada; função publicada; tela ainda não está na Vercel |
| 7 | Influencer IA + Vídeos | **Pronta** (22/10, sessão 3), testada em demo; Omni Flash testado de verdade (vídeo 8 s com áudio em 20 s a 360p); DNA + fotos consistentes testados; migração 0006 aplicada; funções publicadas; tela ainda não está na Vercel |
| 8 | Slides | **Pronta** (22/10, sessão 3), testada em demo (PDF, apresentar, notas); roteiro testado com o Gemini real; migração 0007 aplicada (Slides liberado no banco real); função publicada; tela ainda não está na Vercel |

### 5.1 Fase 1 — o que foi construído
- **Login/cadastro/recuperar senha** (`src/pages/Login.tsx`), tela dividida com a marca.
- **Layout** igual ao original: menu lateral recolhível (Dashboard, Biblioteca | ESTÚDIO IA: Criativos,
  Carrosséis, Vídeos, Thumbnails, Páginas, Copies, Influencer IA, Fotos Pro, Slides | CONTA: Projetos (em
  breve), Treinamentos, Marca (em breve), Configurações | OPERAÇÃO: Administração), cadeado nas ferramentas
  bloqueadas, rodapé com usuário + papel + sair. Barra superior: busca com Ctrl/⌘K, **seletor de modelo**
  agrupado por fornecedor com etiquetas (muda conforme a ferramenta: imagem/texto/vídeo), saldo de créditos,
  modo claro/escuro, notificações, "+ Novo projeto" (modal para escolher ferramenta), avatar. Versão celular
  com menu gaveta. Faixa "Modo demonstração" quando sem Supabase.
- **Dashboard**: boas-vindas, 4 números (criativos, vídeos, produtividade = % de ferramentas usadas em 30
  dias, plano), grade "O que você quer criar hoje?" (grade/lista, selos MAIS USADO / Em breve / N grátis /
  cadeado), "Projetos recentes", "Seu desempenho" (anel), card de Upgrade, card do Assistente (atalhos levam
  às ferramentas; o campo de chat está desativado até a Fase 4).
- **Biblioteca** com filtro por ferramenta; excluir = esconder.
- **Treinamentos** (player YouTube/Vimeo + lista).
- **Configurações**: Perfil, Plano e créditos (planos com checkout + extrato), Chaves de API (Google e
  OpenAI, mostra só final ••••1234), Aparência.
- **Administração**: visão geral (clientes, ativos, receita mensal estimada, gerações 30 dias); Clientes
  (busca, filtro por plano, trocar plano, ajustar créditos com motivo, liberar ferramentas avulsas,
  bloquear, tornar admin); Planos (CRUD, BYOK, créditos iniciais/mensais, ferramentas incluídas, destaque);
  Ferramentas (créditos por geração, gerações grátis, preço e link avulso, ativa/em breve); Modelos (Fase 2);
  Marca (white label com prévia); Pagamentos (produtos, endereços de webhook, log de eventos);
  Treinamentos.
- **Banco** `0001_base.sql`; funções `api-keys` (cifra AES-GCM) e `payment-webhook`.

### 5.2 Fase 2 — Criativos
- Início: **Selecionar modelo** (abre aba Modelos), **Clonar** (Recomendado; envia referência), **Criar do zero**.
- Formulário: 01 Copies (headline + sub-headline, até 10, "+ Adicionar copy", botão **Escrever com os 5
  Mestres da Copy**); 02 Foto(s) da pessoa ("rosto fiel", até 4); 03 Produto/Asset & Logo; 04 Elementos
  opcionais (seta, selo, estrelas, ícones 3D, tipografia 3D, neon, fundo desfocado, CTA) + pedido adicional;
  05 Formato (4:5, 9:16, 1:1) e variações por copy (1, 2, 3, 4, 6). Resumo de custo.
- **5 Mestres**: público + quantidade (1–6) → Avatar Research (Kennedy + Schwartz) e Comitê (Kennedy,
  Schwartz, Halbert, Deutsch, Hormozi), regras do Meta Ads; escolhe quais opções usar. Usa o modelo de texto
  da barra superior; não gasta créditos.
- **Lote**: um por vez, "Gerando seus criativos — X de N", NA FILA, Pausar/Continuar/Parar, salvo no
  IndexedDB **por usuário** → "Lote anterior interrompido — X prontos, Y pendentes" (Descartar/Retomar).
  Erros de conta pausam o lote com o motivo e botão de ação.
- **Ativos de Performance**: Baixar, Salvar, **Editar** (nova versão a partir de pedido em texto), Excluir.
- **Modelos**: busca, categorias, favoritos, detalhe com "Remixar com IA" e "Usar como base".
- Banco `0002_criativos.sql` (templates, favoritos, bucket `templates`); funções `generate-creative` e
  `copy-masters`; prompt em `_shared/criativos.ts`.

### 5.3 Fase 3 — Thumbnails e Fotos Pro
- **Thumbnails**: abas CLONAR CAPA / BUSCAR YOUTUBE / CRIAR DO ZERO. Clonar: link do YouTube (puxa
  `maxresdefault`, cai para `hqdefault`) ou upload → "Extraindo DNA visual da capa..." → configuração com
  indicador de 3 passos: título, subtítulo, texto de destaque, prompt de ajustes, foto da pessoa, quantidade
  1/2/4, 16:9 fixo. Resultados com "16:9 · 2K", Baixar, Salvar, **Prompt** (copia), Excluir; "Suas
  thumbnails". Se a análise falhar, segue só com a imagem. Sem aba Modelos.
- **Fotos Pro**: galeria de estilos (categorias, Recentes/Mais usados/Favoritos, curtidas e usos, "Remixar
  este modelo"); estúdio com upload de 1–4 fotos, "Refinar estúdio" (referência ativa, estilo, quantidade
  1–10 com padrão 4, prompt livre, formato, Expressão, Ângulo, Lente/Foco, Iluminação, Cenário), "Suas fotos
  estão prontas", Gerar mais variações, Nova sessão, Baixar todas.
- A tela "Criar" fica montada ao trocar de aba (não perde fotos/lote).
- Banco `0003_thumbs_fotos.sql` (description, likes + trigger); funções `generate-image`,
  `analyze-thumbnail`, `youtube-search`; fluxo comum em `_shared/runner.ts`; prompts em `_shared/thumbsFotos.ts`.

### 5.4 Fase 4 — Robô de Copy e Assistente
- **Tela** `src/tools/copies/` (abas **Criar Copy · Histórico**, via `labels`/`Library` no `registry.tsx`):
  barra "CONFIGURAÇÃO — Passo N de 6"; 1 tipo de peça (9); 2 tom (6), tamanho (3), mídia (só para Anúncio e
  Post), abordagem; 3 briefing (produto, avatar, dor e resultado obrigatórios; big idea, red line, contexto);
  4 copywriter (8 cards com etiquetas); 5 "A Matriz está trabalhando" → 4 ângulos com Tensão/Promessa/Evitar,
  "Gerar outros ângulos" (manda os já vistos para não repetir), "Gerar com este ângulo"; 6 resultado.
- **Resultado:** versão principal (subtítulos em CAIXA ALTA e **negrito** formatados), variações A/B (5 em
  anúncio, 2–3 nos outros), checklist de qualidade, "O que você quer melhorar?" + atalhos (gera nova versão;
  navegação "Versão N de M"), Mudar ângulo (modal), Copiar (sem os `**`), Salvar, Nova copy e **"Criar
  criativos com estes títulos"** (abre Criativos com 3 títulos via `location.state`).
- **Copywriters:** Hormozi, Halbert, Ogilvy, Brunson, Kennedy, Schwartz, **Joseph Sugarman** (card do ímã —
  escolha minha, o vídeo não mostra o nome) e **"Escola brasileira"** (card "BR" — estilo do mercado de
  lançamentos, sem nomear pessoa; **confirmar com o usuário** se quer um copywriter brasileiro específico).
- **Servidor:** `generate-copy` (`action: "angles"` sem custo, exige acesso; `action: "write"` cobra via
  `runTextGeneration` → `start_generation(kind='text')`, salva tudo em `generations.content`, estorna se
  falhar). Base de conhecimento e prompts em `_shared/copies.ts` (PAS, FAB, AIDA, Schwartz, Brunson,
  Hormozi, 10 perguntas de Kennedy, regras anti-clichê e "sem prova inventada"). Refinar = nova geração
  (cobra de novo). Testado com Gemini 3.8 Flash: ângulos ~16 s, copy de anúncio ~27 s.
- **Assistente do Dashboard** (`src/components/AssistantChat.tsx` + função `assistant-chat`): chat sem custo,
  últimas 12 mensagens, só para quem tem **Copies com acesso completo** (plano/avulso/admin) — decisão para
  a conversa grátis não virar custo de API sem limite; quem não tem vê "O chat com IA vem com o Robô de
  Copy. Ver planos". A conversa não é salva.
- **Biblioteca/Projetos recentes:** cartões de texto mostram o começo da copy.
- **Ainda não feito da especificação:** levar a copy para Carrosséis (Fase 6). Para Páginas já dá para puxar
  uma copy do histórico no formulário "Criar com IA".

### 5.5 Fase 5 — Páginas
- **Tela** `src/tools/paginas/` com abas **Minhas páginas · Templates** (sem Biblioteca: `noLibrary` no
  registry). Início com selo "SURREAL PAGE ARCHITECT", **Criar com IA** e **Importar HTML** (arquivo ou
  colar; blocos sem `data-section` são marcados automaticamente por `ensureSections`).
- **Criar com IA:** Usar template / **Clonar** (print — vai como imagem para a IA — ou link https: o servidor
  baixa o HTML com proteções: só https, sem IP/localhost, 10 s, ~400 KB, sem scripts) / **Do zero**. Formulário:
  nome, sobre, copy (select "Puxar uma copy do Robô de Copy"), checkout, estilo (5), cor, até 4 imagens
  (sobem para `generations/<uid>/paginas/assets/` e a IA recebe os links).
- **Templates:** 6 gerados por mim com o próprio prompt de criação (Gemini 3.8 Flash) em
  `public/page-templates/*.html` + `manifest.json` (Sedução ficou de fora). O admin cadastra mais em
  Administração > Modelos > Páginas (coluna nova `templates.html`; imagem opcional, prévia ao vivo).
- **Editor** (`PageEditor.tsx`): prévia num iframe `sandbox="allow-scripts ..."` **sem** `allow-same-origin`
  com um script injetado (`editorScript.ts`) que destaca/seleciona seções e permite editar textos com duplo
  clique, devolvendo o HTML limpo por `postMessage` (o app só aceita mensagens do próprio iframe). Painéis:
  Chat (IA na página inteira ou na seção selecionada + 7 ações rápidas), Seções (ordem, duplicar, remover,
  "Adicionar seção" com IA e sugestões), Configurações. Desfazer/refazer (50 passos), computador/tablet/
  celular, zoom (padrão "Ajustar": renderiza em 1280 px e reduz), Código, salvamento automático (1,2 s),
  Preview em tela cheia, Baixar, Duplicar, Publicar (endereço editável, link copiável, despublicar).
- **Página pública** `/p/<endereço>` (`src/pages/PublicPage.tsx`, fora do login): busca pela função
  `published_page` (anon) e mostra num iframe com sandbox. **Risco:** páginas de clientes ficam no domínio do
  app — vale moderar/denunciar abuso (phishing) antes de abrir para muitos clientes.
- **Banco** `0004_paginas.sql`: tabela `pages` (RLS: dono; admin lê), `published_page(slug)`,
  `templates.html`, `charge_tool_credits` (edição com IA: admin/BYOK grátis, trial → `EDIT_NEEDS_ACCESS`,
  senão desconta; estorno via `grant_credits` se a IA falhar). 9 testes novos em `npm run test:sql`.
- **Servidor** `generate-page`: `create` (cobra 1 geração de Páginas, cria a linha em `pages`, estorna e não
  cria nada se falhar), `edit` e `section` (cobram `PAGE_EDIT_COST` = 1 crédito). A IA devolve **HTML puro**
  (com JSON ela quebrava em 4 de 6 páginas) e usa `thinkingLevel: "low"` (`generateText(..., fast: true)`).
  Tempos medidos: página nova 42–57 s, editar seção ~6 s, página inteira ~47 s, nova seção ~9 s. Limite das
  Edge Functions: 150 s.

### 5.6 Fase 6 — Carrosséis ("Fábrica de Carrosséis")
- **Tela** `src/tools/carrosseis/` com abas **Meus carrosséis · Templates** (sem Biblioteca). Formulário "Novo
  carrossel": template (5 cards com prévia), tema, copy (select do Robô de Copy; o Robô de Copy também tem
  "Criar carrossel com esta copy", que abre o formulário preenchido via `location.state`), quantidade (3–12),
  tom, CTA, foto/nome/@ do autor. "Criar com IA" ou "Começar em branco".
- **Modelo de dados** (`CarouselData` em `lib/types.ts`): slides → camadas `text | image | shape | author`
  com x/y/w/h em % do slide, fonte em px na base de 1080; fundo com cor, imagem (posição, zoom, escurecer).
  Templates em `templates.ts` (`build(role, textos, i, total)` para capa/conteúdo/CTA; `relayout` troca o
  layout mantendo os textos; `renumber` atualiza o "N/total").
- **Renderizador** `SlideView.tsx` (o mesmo na edição, nas miniaturas e na exportação): arrastar,
  redimensionar pelo canto, dois cliques para editar, **auto-ajuste do tamanho do texto à caixa** (`FitText`).
- **Editor** `CarouselEditor.tsx` (ver README). Exportação no navegador com `html-to-image` + `jszip`,
  carregados só ao exportar; os slides são desenhados em 1080 px fora da tela. Fontes Playfair Display,
  Anton e Montserrat adicionadas no `index.html` com `crossorigin` (necessário para embutir no PNG).
  Imagens de fundo de outros sites podem falhar na exportação (CORS) — as enviadas/geradas ficam no Storage.
- **Imagens:** `ImagePicker.tsx` (computador → `uploadAsset(..., "carrosseis")`, IA → `generate-carousel`
  `image` = 1 geração, biblioteca → gerações de imagem do usuário).
- **Banco** `0005_carrosseis.sql`: tabela `carousels` (RLS dono; admin lê), formato com check. 5 testes novos.
- **Servidor** `generate-carousel`: `script` (JSON com slides + legenda; estilo de escrita por template),
  `caption` (1 crédito via `charge_tool_credits`), `image` (`runImageGeneration` com `tool: "carrosseis"`).
  Medido com Gemini 3.8 Flash: roteiro 12–15 s, legenda 5 s.
- Não feito: "Modo navegação (Shift+Scroll)" do vídeo (zoom do canvas com o mouse) e o template ser
  cadastrável pelo admin (novos templates entram no código).

### 5.7 Fase 7 — Influencer IA e Vídeos
- **Mudança de modelo de vídeo:** a doc oficial (ai.google.dev/gemini-api/docs/video) diz que o **Veo 3.1
  Preview foi desligado na API do Gemini em 22/10/2026**. O substituto indicado é o **Gemini Omni Flash**
  (`gemini-omni-1.1-flash`), pela **Interactions API** (`POST /v1beta/interactions`, header
  `Api-Revision: 2026-05-20`), com `background: true` e consulta em `GET /v1beta/interactions/{id}`
  (status `in_progress`/`completed`/`failed`/`cancelled`). Vídeo vem em base64 nos `steps`. Edição e extensão
  mandam o próprio vídeo anterior no `input` (`{type: "video", data, mime_type}`) com
  `generation_config.video_config.task` = `edit`/`extend`, **sem** `previous_interaction_id` e **sem** `aspect_ratio`
  (o Omni recusa os dois junto com a tarefa; corrigido em 29/10/2026). A extensão devolve o vídeo inteiro (8 s → 16 s)
  e a resposta repete o vídeo enviado num passo `user_input`: o vídeo novo é o do último `model_output`. Sem parâmetro de
  duração (pedido de ~8 s no prompt; o teste deu 8,0 s), sem voz pronta (voz/emoção/idioma vão no prompt),
  aspect `9:16`/`16:9`, resolução `360p`/`720p`/`1080p`. Preço oficial: **~US$ 0,10/s em 720p** (≈ US$ 0,80
  por clipe de 8 s); só no plano pago do Google. ElevenLabs não foi usado.
- **Preço dos créditos de Vídeos:** resolvido em 23/10 (migração 0008): 60 créditos por clipe e sem vídeo
  grátis no Free (ver seção 7, "Preços e créditos").
- **Banco** `0006_influencer_videos.sql`: tabela `influencers` (DNA jsonb, refs, photos jsonb, cover, public);
  RLS dono + leitura dos `public` por qualquer logado; gatilho impede cliente de publicar. 5 testes novos.
  Vídeos ficam em `generations` (tool `videos`, kind `video`) com `content.status`, `interaction_id`, `params`.
- **Servidor:** `generate-influencer` (`create` = DNA via Gemini com as fotos; `photo` = `runImageGeneration`
  com até 3 referências — fotos enviadas + primeiras fotos de rosto — e gancho `onSaved` que adiciona a foto à
  galeria e define a capa; `clone` = copia influencer pronto). `generate-video` (`script` sem custo; `start`
  cobra 1 geração e inicia no Google; `status` baixa o MP4 para o Storage quando pronto ou estorna se falhar).
- **Telas:** `src/tools/influencer/` (início, assistente 4 passos, perfil) e `src/tools/videos/` (assistente
  6 passos, progresso, resultado com Info/Refinar/Estender/Variar, "Seus vídeos" que retoma os que ficaram
  gerando). Influencer → Criativos (`peopleUrls`), Carrosséis (`authorName`/`avatarUrl`), Vídeos
  (`influencerId`) via `location.state`; `urlToInputImage` em `lib/images.ts`.
- Não feito: botão "ouvir" a voz (o modelo não tem vozes fixas para prévia); ElevenLabs.
- **23/10 — vídeos com influencer "presos":** o Omni recusa (`INVALID_ARGUMENT`, na hora) vídeo cujas fotos
  de referência mostram rosto de pessoa real conhecida (testado: influencer "Thomas Shelby"/Cillian Murphy
  falha até com 1 foto e texto neutro; influencer de rosto inventado funciona, com ou sem
  `task: reference_to_video`). Corrigido no app: `videoStatus` não transforma mais a resposta "failed" em
  exceção (a tela ficava em "Criando seu vídeo" para sempre), a consulta desiste após ~30 s de erros seguidos
  ou 10 min, trava contra clique duplo (ref, não estado), mensagem do Google lida de `errors` com explicação
  para o cliente, e avisos sobre famosos no Influencer e no Vídeo.

### 5.8 Fase 8 — Slides ("Slides Dopaminérgicos")
- Decisão do usuário (22/10): **reaproveitar o motor do Carrossel em 16:9, roteiro por IA e PDF**.
- **Banco** `0007_slides.sql`: `carousels.kind` (`carrossel` | `slides`) + índice; `tools.slides.coming_soon = false`
  (aplicado no banco real). No demo, `seed.ts` e `seedVersion 4` liberam Slides em dados antigos.
- **Templates** 16:9 em `src/tools/carrosseis/templates.ts` (`SLIDE_TEMPLATES`: dopamina, impacto, aula, minimal,
  vsl; base 1080 × 608). `templateById` procura nas duas listas; `buildSlides` copia as notas.
- **Telas:** `CarrosseisCreate` e `CarouselTemplateGallery` recebem `kind` (config com textos, templates,
  quantidades 6–30, campo Objetivo); o registry monta Slides com `kind="slides"`. `CarouselEditor` com
  `isSlides`: só 16:9, painel de notas, botão Apresentar no lugar de Legenda IA, exportação PDF (jsPDF,
  carregado só ao exportar; JPEG 0,9 em 2x — com PNG o PDF de 10 slides passava de 100 MB) e ZIP com notas.
  `Presenter.tsx`: tela cheia, teclado, notas (N).
- **Servidor:** `generate-carousel` com `kind: "slides"` → `slidesPrompt` (uma ideia por tela, loops de
  curiosidade, quebras de padrão, notas por slide), cobra a ferramenta `slides`; imagem com `kind` cobra Slides.
  Teste real: 8 slides + notas em 20 s.
- Não feito: exportar PPTX (dá para adicionar com `pptxgenjs`), transições/animações entre slides.

---

## 6. Arquitetura e decisões técnicas

**Stack:** React 19 + Vite 6 + TypeScript + Tailwind CSS 4 (tokens em `src/index.css`, tema claro/escuro por
classe `.dark`), react-router 7, sonner (avisos), lucide-react (ícones). Fontes Inter (texto) e Sora
(títulos; trocável no white label). Backend: Supabase (Auth, Postgres com RLS, Storage, Edge Functions em
Deno). Hospedagem: Vercel (`vercel.json` com rewrite SPA).

**Estrutura:**
```
src/
  lib/backend/types.ts     interface Backend (tudo que as telas pedem ao servidor)
  lib/backend/supabase.ts  implementação real (tabelas + RPC + Edge Functions)
  lib/backend/local.ts     modo demonstração (localStorage) — repete as regras do SQL
  lib/backend/demoArt.ts   imagens simuladas no canvas (demo) + modelos/estilos de exemplo
  lib/backend/seed.ts      ferramentas, planos e marca iniciais (iguais ao SQL)
  lib/catalog.ts           ícone/cor/rota/fase de cada ferramenta + lista de modelos de IA
  lib/types.ts             tipos (Profile, Plan, Tool, Generation, Template, requests...)
  lib/images.ts            reduz imagens (máx. 1280 px) e converte para base64; download
  lib/kvStore.ts           IndexedDB (lote de criativos)
  state/app.tsx            sessão, perfil, marca (aplica cores/fonte), ferramentas, planos, acesso, tema
  state/models.ts          modelo escolhido na barra superior (por tipo, no localStorage)
  components/              layout, ui (Button, Card, Input, Modal, Tabs...), ImageDrop, LockCard,
                           TemplateGallery, GenerationCard, Logo
  pages/                   Login, Dashboard, Library, ToolPage, Trainings, Settings, admin/*
  tools/registry.tsx       quais ferramentas têm tela própria (Create/Models)
  tools/criativos|thumbnails|fotos/   telas de cada ferramenta
  tools/useImageRuns.ts, ResultCard.tsx  fila simples e card de resultado (Thumbnails/Fotos)
supabase/
  migrations/0001..0003    banco (rodar em ordem) — SETUP-COMPLETO.sql = as três juntas
  functions/_shared/       ai.ts (Gemini/OpenAI), runner.ts (cobra→gera→salva→estorna), supabase.ts
                           (clientes, resolveApiKey BYOK), crypto.ts (AES-GCM), criativos.ts, thumbsFotos.ts
  functions/<nome>/index.ts  10 funções (+ generate-copy e assistant-chat na Fase 4; generate-page na Fase 5)
  tests/sql.test.mjs       teste do banco com PGlite
docs/                      MAPA-DO-SISTEMA.md, este arquivo, (telas/ e transcricoes/ só local)
```

**Decisões importantes:**
- **Uma interface `Backend` com duas implementações** (Supabase e demo). Sem `.env` o app inteiro funciona no
  navegador, com imagens simuladas — útil para mostrar e testar telas. Toda regra nova no SQL precisa ser
  repetida em `local.ts`.
- **Prompts ficam no servidor** (Edge Functions), não no navegador.
- **Uma imagem por chamada** de função; o navegador controla a fila (pausar/retomar, evita timeout).
- **Imagens enviadas vão em base64** no corpo da chamada (reduzidas a 1280 px). Referências já salvas
  (modelos, criativo a editar, capa do YouTube) são baixadas pelo servidor apenas de endereços permitidos
  (Storage do projeto, `i.ytimg.com`, `img.youtube.com`) — `fetchAllowedImage` evita SSRF.
- **Modelos de IA** (`_shared/ai.ts`): Nano Banana 2 = `gemini-3.1-flash-image` (confirmado na doc do Google
  em 22/10/2026), Nano Banana Pro = `gemini-3-pro-image-preview`, Nano Banana 1 = `gemini-2.5-flash-image`,
  GPT Image 2 = `gpt-image-2` (confirmado na doc da OpenAI), GPT Image 1 = `gpt-image-1`, texto = IDs
  `gemini-flash` → `gemini-3.8-flash` (padrão), `gemini-pro` → `gemini-3.1-pro-preview`, `gpt-5`. Análise de
  imagem (DNA) e 5 Mestres usam `gemini-flash` por padrão. (Até 22/10 eram `gemini-2.5-pro`/`gemini-2.5-flash`,
  retirados pelo Google para contas novas.)
  Gemini: `generateContent` com `responseModalities` e `imageConfig.aspectRatio`; OpenAI: `/images/edits`
  (com referências, multipart `image[]`) ou `/images/generations`, tamanhos 1024x1024 / 1024x1536 / 1536x1024.
- **Chaves BYOK**: cifradas com AES-GCM (chave derivada de `API_KEYS_SECRET`), salvas só pela função
  `api-keys`, que valida a chave no provedor; o navegador só lê `provider`, `last4`, `created_at`.
- **Arquivos gerados** no bucket público `generations/<user_id>/<ferramenta>/<id>.png` (links públicos, mas
  com nomes impossíveis de adivinhar).
- O seletor de modelo lembra a escolha por tipo (imagem/texto/vídeo) no navegador.

---

## 7. Regras de negócio implementadas

- **Primeiro usuário cadastrado = admin.** Os demais entram como cliente no plano `free` (créditos iniciais do
  plano free = 0).
- **Acesso a uma ferramenta** (`tool_access`): `disabled` se desativada/em breve; `full` se admin, se o plano
  inclui a ferramenta ou se ela foi liberada avulsa (`user_tools`); `trial` enquanto houver gerações grátis
  (contadas por gerações `mode='trial'`, inclusive as escondidas — "Excluir" só esconde, então não devolve
  o grátis); senão `locked`.
- **Cobrança** (`start_generation`, atômica): admin e trial não pagam; plano BYOK não gasta créditos (usa a
  chave do cliente); senão desconta `credit_cost` da ferramenta, lança no extrato; sem saldo → `NO_CREDITS`.
  Falha na geração → `refund_generation` devolve créditos e apaga o registro (o grátis também volta).
- **Preços e créditos (definidos com o dono em 23/10/2026, migração `0008_precos.sql`):**
  - Base de custo (preço oficial do Google, dólar a R$ 5,50; texto pelo preço de 2027, que dobra): imagem
    Nano Banana 2 ≈ R$ 0,39 (Pro ≈ R$ 0,74); copy ≈ R$ 0,17; página ≈ R$ 0,50; roteiro de carrossel/slides
    ≈ R$ 0,11/0,25; vídeo 8 s (Omni 720p) ≈ R$ 4,40. Antes, com 1.000 créditos a R$ 147 e imagem a 2
    créditos, **cada imagem dava prejuízo**.
  - **Planos:** Free (R$ 0, 0 créditos, só gerações grátis); **Básico R$ 37 — 150 créditos/mês**, sem chave
    própria; **Premium R$ 119 — 500 créditos/mês** (destaque). Crédito ≈ R$ 0,24–0,25 para o cliente; custo
    de API ≈ R$ 0,08 por crédito. O BYOK continua disponível para planos criados no admin.
  - **Créditos por geração:** imagem (Criativos, Thumbnails, Fotos Pro, Influencer, imagem de carrossel ou
    slide) 5; Copy 2; Página com IA 8; edição/seção de página com IA 3 (`PAGE_EDIT_COST`); roteiro de
    Carrossel 2; roteiro de Slides 3; Legenda IA 1; Vídeo 60. Grátis: ângulos, 5 Mestres, DNA do avatar,
    roteiro de vídeo, assistente. Imagem dentro de carrossel/slide cobra o custo de Criativos
    (`start_generation(..., p_cost)`).
  - **Gerações grátis (Free):** 1 em cada ferramenta; **Vídeos 0**.
  - **Renovação mensal:** `renew_plan_credits` **completa o saldo até o limite mensal** (não acumula);
    quem tem mais que o limite (ex.: comprou pacote) não perde nada. Desde a 0009 o limite é o do plano
    **mais** os créditos inclusos de cada ferramenta comprada avulsa (`credit_limit`).
- **1 crédito por uso de IA (definido com o dono em 25/10/2026, migração `0011_credito_por_uso.sql`):**
  substitui os custos da 0008. Toda geração custa 1 crédito (`tools.credit_cost`) e as ações extras custam
  `tools.extra_credit_cost` (padrão 1): edição/seção de página com IA, Legenda IA e imagem dentro de carrossel
  ou slide (antes `PAGE_EDIT_COST` = 3, `CAPTION_COST` = 1 e o custo de Criativos, fixos no código; agora as
  funções leem do banco com `extraCost` em `_shared/runner.ts`). Cada ferramenta sai por **R$ 29/mês com 20
  créditos** inclusos. O plano `free` virou **"Teste"**: cada ferramenta tem o próprio teste grátis
  (`free_trials`, 0 = bloqueada direto). Para manter a conta, Básico passou a 30 créditos/mês, Premium a 100 e as
  recargas a 20/60/200 (mesmos preços). Continuam grátis (não cobram crédito): ângulos e 5 Mestres da Copy, DNA
  da thumbnail e do influencer, roteiro de vídeo e o assistente.
  - **Margem no admin:** Administração > Ferramentas mostra o custo real estimado de cada uso (`API_COST_BRL` em
    `src/lib/offers.ts`), o crédito mais barato que se vende hoje (ferramenta, plano ou recarga) e o alerta
    "Prejuízo provável" com o mínimo de créditos sugerido. **Vídeos a 1 crédito dá prejuízo** (≈ R$ 4,40 por
    clipe contra R$ 1,19 a R$ 1,45 pagos por crédito): o admin sugere 4 créditos.
- **Custo de API e margem no admin (25/10/2026):** Administração > Ferramentas abre com a tabela de custo de API
  por uso de cada ferramenta (`API_COST_USD` em `src/lib/offers.ts`: imagem Nano Banana 2 US$ 0,067; copy
  US$ 0,031; página US$ 0,091 e edição US$ 0,036; roteiro de carrossel US$ 0,02 e de slides US$ 0,045; vídeo 8 s
  Omni 720p US$ 0,80) e as premissas editáveis (dólar R$ 5,50, taxa da plataforma 9,9% + R$ 1,00), guardadas no
  navegador do admin. Os formulários de plano, recarga e ferramenta mostram, para os créditos daquela oferta,
  quantos usos dá em cada ferramenta, o custo de API se o cliente gastar tudo, o lucro e a margem; os cards
  mostram a faixa de margem e o pior caso. Com os valores de 25/10: compra avulsa (R$ 29, 20 créditos) dá 61% em
  imagens, 75% em copies e 52% em páginas; Básico 58% em imagens; **Vídeos a 1 crédito dá prejuízo em todas as
  ofertas** (-217% na avulsa).
- **Funil por ferramenta (definido com o dono em 23/10/2026, migração `0009_funil_ferramentas.sql`):** um
  anúncio para cada ferramenta; quem compra recebe **só aquela ferramenta e os créditos dela**; as outras
  ficam como upsell dentro do app. Escada de preços (tudo editável no admin):
  - **Entrada:** ferramenta avulsa **R$ 27/mês com 100 créditos** (≈ 20 imagens ou 50 copies); **Vídeos
    R$ 47/mês com 200 créditos** (3 vídeos). Campos novos em `tools`: `included_credits`, `recurring`
    (mensal ou pagamento único) e `pitch` (texto de venda do cadeado e da loja).
  - **Order bump** (configurado na plataforma de pagamento): pacote de créditos ou segunda ferramenta, cada um
    cadastrado como produto em Pagamentos.
  - **Upsell dentro do app:** outra ferramenta por R$ 27 ou o **Básico por R$ 37** ("só R$ 10 a mais", todas
    as ferramentas e 150 créditos); depois o **Premium R$ 119**.
  - **Recargas** (`credit_packs`, editáveis em Administração > Planos): 100 por R$ 29, 300 por R$ 79
    (destaque), 1.000 por R$ 247 — sempre mais caras por crédito que o Premium (R$ 0,238), para o plano
    continuar sendo a melhor compra.
  - **Onde o cliente vê as ofertas:** cadeado (preço, créditos inclusos, comparação com o plano), selo de
    geração grátis ("Liberar por R$ 27/mês"), card de upgrade no início (próximo degrau, com a diferença do que
    ele já paga) e Configurações > Plano e créditos (recargas, planos e "Libere mais ferramentas").
  - **Links de checkout** saem com `?email=&name=` do cliente (a venda cai na mesma conta pelo webhook) e
    `utm_source=app&utm_medium=<lugar>` (cadeado, teste, loja, recarga, planos, inicio) para medir de onde
    vem cada upsell.
- **Admin troca plano** → soma os créditos iniciais do novo plano. Ajuste manual de créditos com motivo.
- **Cliente não consegue** alterar o próprio papel, plano, créditos, status ou e-mail (trigger), nem chamar
  funções do servidor, nem ler chaves cifradas, nem alterar custo/modo das gerações (só título, salvo, oculto).
- **Webhook**: `?provider=hotmart|kiwify|ticto|outro&token=WEBHOOK_TOKEN`. Normaliza eventos:
  - Hotmart: `PURCHASE_APPROVED` (renovação se `recurrence_number > 1`), revoga em REFUNDED/CHARGEBACK/
    CANCELED/SUBSCRIPTION_CANCELLATION. Campos `data.buyer.email`, `data.product.id`.
  - Kiwify: `order_approved`/`paid`, `subscription_renewed`, revoga em refunded/chargeback/canceled.
    Campos `Customer.email`, `Product.product_id`.
  - Ticto: `authorized`/`approved`/`paid`, revoga em refunded/chargeback/canceled. Campos `customer.email`,
    `item.product_id`.
  - Outro: `{event: approved|renewed|refunded, email, name, product_id, transaction_id}` (Stripe, Doppus,
    n8n, Make).
  - Aprovado: cria a conta por convite se não existir; plano → `admin_set_plan`; ferramenta →
    `grant_tool_purchase` (libera e **soma os créditos inclusos**); créditos → `grant_credits`. Renovação de
    plano → `renew_plan_credits`; de ferramenta → `grant_tool_purchase(..., true)` (os dois completam até o
    limite mensal). Reembolso/cancelamento → volta para `free` ou retira a ferramenta (os créditos ficam).
  - **Venda repetida:** o código da transação (Hotmart `purchase.transaction`, Kiwify `order_id`, Ticto
    `order.hash`) fica em `payment_events.transaction`; a mesma notificação reenviada é registrada como
    `duplicate` e não libera de novo. Erro do banco vira `error` + resposta 500 (a plataforma reenvia).
  - Tudo registrado em `payment_events` (Administração > Pagamentos > Últimas notificações).

- **Landing page de vendas** (`/oferta`, migração `0010_landing.sql`): página curta e escura, focada na VSL
  (headline → VSL → botão), depois dor, mecanismo único ("Motor de Padrões Validados": cada ferramenta parte de
  um padrão que já vende, não de uma tela em branco), as ferramentas ativas e o botão final com garantia. Tudo
  editável em **Administração > Landing page** (tabela `landing_page`, jsonb; campo vazio usa o texto padrão de
  `src/lib/landing.ts`). VSL aceita link (YouTube, Vimeo, Panda, iframe da VTurb) ou código de incorporação
  (roda num iframe isolado; se tiver `<iframe src>`, usa o endereço direto). Opções: vídeo vertical, botão
  que aparece depois de X segundos (o resto da página junto) e link do checkout, que recebe os parâmetros do
  anúncio (`utm_*`, `src`, `sck`...).
- **Seletor de modelo:** só mostra modelos de provedores com chave. `api-keys` (GET) diz se a plataforma tem
  `OPENAI_API_KEY`/`GOOGLE_API_KEY`; no BYOK valem as chaves do cliente. Sem chave da OpenAI os GPT somem e quem
  tinha escolhido um volta para o Gemini (`src/state/models.ts`).

### 7.1 Como colocar o funil para vender (passo a passo)

1. **Na Hotmart/Kiwify**, crie um produto de assinatura mensal para cada ferramenta que vai anunciar
   (comece por Criativos, Thumbnails, Influencer IA e Robô de Copy), um para cada plano (Básico R$ 37,
   Premium R$ 119) e um de pagamento único para cada recarga.
2. **Order bump:** no checkout de cada ferramenta, adicione como order bump a Recarga P (100 créditos,
   R$ 17–19 no bump) ou outra ferramenta. O bump chega pelo webhook como uma venda separada, com o ID do
   próprio produto.
3. **Webhook:** em cada plataforma, cadastre o endereço de Administração > Pagamentos (troque
   `SEU_WEBHOOK_TOKEN` pelo valor de `WEBHOOK_TOKEN` em `secrets.local`). Marque os eventos de compra
   aprovada, renovação, reembolso, chargeback e cancelamento.
4. **Administração > Pagamentos > Novo produto:** um cadastro por produto da plataforma (ID do produto →
   o que libera). Ferramenta = "Uma ferramenta avulsa"; plano = "Um plano"; recarga e bump de créditos =
   "Pacote de créditos" com a mesma quantidade.
5. **Administração > Ferramentas:** cole o link de checkout de cada ferramenta e ajuste preço, créditos
   inclusos e texto de venda. **Administração > Planos:** links dos planos e das recargas.
6. Confira o card **"Pendências do funil"** no topo de Pagamentos: ele lista o que falta (link, produto
   cadastrado, ferramenta sem créditos inclusos). Quando ficar verde, o funil está fechado.
7. Faça uma compra de teste (cupom de 100% ou valor mínimo) e veja em "Últimas notificações" se ficou
   `processed` com "+100 créditos".

---

## 8. Especificação completa das fases que faltam (4 a 8)

Ordem recomendada (do mapa): **4 Copies → 5 Páginas → 6 Carrosséis → 7 Influencer IA + Vídeos → 8 Slides.**
Padrão para cada ferramenta nova (igual às Fases 2–3):
1. Migração `000N_<ferramenta>.sql` se precisar de tabela nova (e repetir em `local.ts`).
2. Edge Function de geração usando `runImageGeneration` (imagem) ou um equivalente para texto/vídeo que
   chame `start_generation`/`refund_generation`, com prompt em `_shared/`.
3. Métodos novos na interface `Backend` (`types.ts`) + `supabase.ts` + `local.ts` (simulação em `demoArt.ts`).
4. Tela em `src/tools/<ferramenta>/` e registro em `src/tools/registry.tsx` (Create e, se houver, Models).
5. Atualizar `README.md`, `npm run test:sql`, `npm run check:functions`, testar no navegador em demo e real.

### 8.1 Fase 4 — Copies (Robô de Copy) + assistente do Dashboard
Tela com abas **Criar Copy · Histórico**, barra "CONFIGURAÇÃO — Passo N de 6", assistente de 6 passos:
1. **O que você quer criar?** ("Cada tipo de peça tem uma estrutura, framework e CTA próprios"): Anúncio pago
   (Meta Ads, Google Ads, YouTube, TikTok) · Página de vendas (hero, dor, diagnóstico, mecanismo, oferta e CTA)
   · VSL (roteiro de vídeo de vendas com crença, mecanismo e oferta) · Página de captura (isca digital, lista
   de espera, inscrição, lead) · E-mail/sequência (nutrição, lançamento, carrinho, boas-vindas, broadcast) ·
   WhatsApp/comunidade (follow-up, grupo, broadcast, convite) · Post para redes sociais (Instagram, LinkedIn,
   X, Facebook) · Página institucional (home, sobre, serviços, portfólio) · Webinário/evento (página de
   inscrição, convite, lembrete).
2. **Como você quer essa copy?** Tom da escrita: Persuasivo, Direto e agressivo, Educativo, Storytelling,
   Provocador, Empático. Tamanho: Curta, Média, Longa ("o tamanho se adapta ao tipo de peça escolhido: Curta =
   versão enxuta, Média = equilibrada, Longa = completa"). Mídia: Meta Ads, Google Ads, YouTube, TikTok Ads,
   LinkedIn Ads. Tipo de abordagem: **Diagnóstica** ("revela o problema real, quebra crenças e prepara o
   desejo") ou **Persuasiva** ("conecta dor, desejo, mecanismo, prova e CTA para levar à ação").
3. **Briefing**: produto/serviço, avatar (quem é), maior dor/problema, resultado prometido, big idea
   (opcional), red line (opcional), contexto.
4. **Escolha o copywriter** ("Cada copywriter tem um estilo único"): Alex Hormozi (lógica de valor brutal,
   ofertas impossíveis de recusar, sem blá-blá; tags Value Stack, Direto, Lógica), Gary Halbert (o príncipe da
   copy, stories que prendem, emoção, headlines lendárias; Storytelling, Emocional, Clássico), David Ogilvy (o
   pai da publicidade, pesquisa profunda, autoridade, copy que educa e vende; Autoridade, Pesquisa, Premium),
   Russell Brunson (expert secrets, epiphany bridge, hero's journey, copy que constrói movimento; Funil, Hero
   Journey, Movimento), Dan Kennedy (sem piedade, marketing de resposta direta puro, faz o avatar agir agora;
   Resposta Direta, Urgência, Hard sell), Eugene Schwartz, um com ícone de ímã e um "BR" (copywriter
   brasileiro — a definir). Cada card explica o estilo.
5. **"A Matriz está trabalhando."** ("Sua estratégia está sendo montada antes de virar copy") → "Encontrando
   os melhores ângulos para essa copy... NO ESTILO DE <COPYWRITER>". Modal **"Mudar ângulo da copy"** ("A
   Matriz traçou direções estratégicas distintas para o seu briefing. Escolha por onde atacar"): cada ângulo
   tem título, etiquetas (Recomendado, Diagnóstico, Direto, Pedagógico, Provocativo, Contraintuitivo),
   descrição, **Tensão**, **Promessa** e **Evitar**; botões "Gerar outros ângulos" e "Gerar com este ângulo".
   Exemplo do vídeo: ângulo do emagrecimento "medo de entrar na água" vs "medo de ir à academia porque olham".
6. **Resultado/Revisão** (Passo 5–6): versão principal + variações A/B ("o Meta pede pelo menos 5"),
   **checklist de qualidade** (gancho com tensão específica, mensagem clara, sem prova inventada, urgência
   calibrada), campo "O que você quer melhorar?" (ex.: "mais agressivo"), botão copiar.
- Base de conhecimento: frameworks (PAS — Problema/Agitação/Solução; FAB — Funções/Vantagens/Benefícios;
  Brunson etc.) e "swipe files" dos copywriters, para a IA seguir critérios em vez de "delirar". Livros
  citados no vídeo: "Palavras que vendem milhões" (10 perguntas de Kennedy), "Manual do Copywriter",
  "Copywriting persuasivo", "Segredos dos Experts" (Brunson).
- A copy gerada pode ser levada para Criativos, Carrosséis e Páginas.
- **Histórico**: copies anteriores (tabela `generations` com `kind='text'` e `content` com a copy).
- **Implementação sugerida**: função `generate-copy` com etapas (1) ângulos (JSON) e (2) copy com o ângulo
  escolhido + variações + checklist; usar `start_generation` na etapa (2) (custo Copies = 1 crédito);
  etapa de ângulos sem custo (como `copy-masters`). Modelo de texto da barra superior (Gemini 2.5 Pro
  padrão). Integrar o **chat do Assistente do Dashboard** (hoje desativado) com uma função de texto simples.

### 8.2 Fase 5 — Páginas (landing pages)
- Tela inicial: selo "SURREAL PAGE ARCHITECT", "Páginas que conquistam e convertem — Crie landing pages premium
  com IA. Edite visualmente e publique em segundos", botões **Criar com IA** e **Importar HTML**; "Minhas
  páginas" (cards com nome, "há N dias", menu ⋮).
- **Importar HTML**: modal com upload de arquivo **ou** colar o código.
- **Criar com IA** → "PÁGINAS · IA — Como você quer criar sua página? Escolha o ponto de partida":
  **Usar template** (da biblioteca ou importe um HTML externo), **Clonar** (envie imagem ou link de
  referência; a IA lê o design e remixa com sua copy), **Do zero** (descreva tudo num prompt aberto; anexe
  imagens, HTML, links).
- **Editor visual**: barra com breadcrumb (Páginas › nome), desfazer/refazer, pré-visualização
  desktop/tablet/mobile, zoom 100%, ver **Código**, "Salvo há Ns", importar/duplicar/baixar, **Preview**,
  **Salvar**, **Publicar**. Coluna de ícones (Chat, Elementos, Seções, Layout, Componentes, Texto, IA, Config).
  Árvore de seções (Hero, Section-1…9, Footer) com "+ Adicionar Seção".
- **Chat de edição com IA** ("Use o chat para editar a página inteira com IA, ou clique em ações rápidas") com
  ações rápidas: Mudar cores, Melhorar copy, Espaçamento, Reestilizar hero, Dark mode, Light mode, Mobile
  first; campo "Descreva uma alteração...".
- **Templates prontos** (modal com "Importar HTML" e "Remixar" em cada um): Página Jardinagem, Curso de
  Violão ("Mestre do Violão"), Finanças da Família, Máquina de Vendas Instagram ("InstaMastery": hero,
  dores, módulos 1–4 + bônus, depoimentos, oferta 12x R$ 49,90 / R$ 497, garantia 7 dias), Sedução ("O
  Método Psicológico..."), "Criativos ilimitados, custo zero", Netflix-like. Preview em tela cheia com
  desktop/tablet/mobile e "Usar este".
- Exemplo gerado no vídeo: a própria landing do FlowSell ("Seu hub de geração com IA para criar mais, vender
  mais e escalar mais").
- **Implementação sugerida**: guardar páginas como HTML + JSON de seções (tabela `pages` com
  `user_id, name, html, published_slug, updated_at`); edição por seção via IA (função `edit-page` recebe HTML
  da seção + pedido e devolve HTML); render em `<iframe sandbox>`; publicar = servir HTML em rota pública
  (`/p/<slug>`) ou exportar arquivo. Atenção a XSS: HTML de usuário só em iframe sandbox/subdomínio separado.

### 8.3 Fase 6 — Carrosséis ("Fábrica de Carrosséis")
- Editor de slides (ex.: "Novo Carrossel — Storytelling Cinematográfico", "Slide N de 10", ‹ ›), 5 chips de
  formato no topo (pequenos demais para ler no vídeo; o mapa cita 1:1, 4:5 e 9:16), zoom, desfazer/refazer,
  **Legenda IA**, **Exportar**.
- Painel lateral: "Adicionar (imagem, texto, forma...)", adicionar imagem (Enviar do computador / Gerar com
  IA / Da biblioteca), **imagem de fundo da capa** (do computador ou gerar com IA), Posição X/Y, Zoom,
  "Sombra para destaque do título" (on/off), Tamanho, Posição vertical, Opacidade, Cor (#hex), **Camadas**
  (textos/imagens), Layout do slide, Ajustes avançados. Elemento selecionado: largura/altura, rotação,
  opacidade, substituir avatar (upload/biblioteca), nome/@, zoom do avatar, offsets.
- **Selo de autor** (foto + @ do Instagram, ex.: "Lucas Melo @lucasmelo") em cada slide; slide final com CTA
  ("comente X para receber...").
- "Modo navegação — arraste para mover (Shift+Scroll)"; "+ Novo slide".
- Templates (o dono pode adicionar mais): Storytelling cinematográfico (ex.: Thomas Edison), "metadinha",
  meme, formato Twitter/X, estilo "esse constrói / esse destrói" (comparativo).
- **Implementação sugerida**: modelo de dados em JSON (slides → camadas com x/y/w/h/estilo), render com HTML/CSS
  ou canvas, exportar PNG por slide (ex.: `html-to-image`) e ZIP; IA gera o roteiro (texto por slide) a partir
  de tema/copy (função de texto) e imagens via `generate-image`; legenda com IA.

### 8.4 Fase 7 — Influencer IA
- "NOVO · POWERED BY AI — Crie seu Influencer IA. Gere 20+ fotos realistas de um avatar consistente. Use em
  criativos, carrosséis e vídeos." Botão **Criar novo influencer**. Cards: **Criar do zero** (upload de
  referência ou descreva), **Meus influencers** (gerencie e use os seus), **Usar pronto** (biblioteca da
  plataforma), **Gerar vídeo** (vídeo UGC com IA).
- Assistente em 4 passos (barra de progresso): 1 **Como criar?** (Upload de referência — use uma foto base
  como referência visual; Descrever em texto — crie do zero descrevendo a aparência; Combinar referências —
  misture várias fotos para um look único); 2 **Identidade** ("Dê personalidade ao seu avatar": nome — ex.
  Maya Torres; nicho — lifestyle, fitness, moda, tech, beauty, gaming, food, viagem; bio curta; idade;
  gênero); 3 aparência; 4 revisão. Geração inicial de ~10 imagens com estilo (ex.: natural, casual) →
  aviso "10 fotos geradas!".
- Perfil do influencer: foto, nome, nicho, "10 fotos"; botões **Gerar mais**, **Criativo**, **Carrossel**,
  **Vídeo UGC**, **Baixar tudo**; filtros Todas, Rosto, Corpo inteiro, Cenário, Com produto, Lifestyle;
  galeria numerada; **"DNA do Avatar"** (JSON copiável com "Copiar JSON"; os campos estão ilegíveis no vídeo —
  sugestão: idade, etnia, cabelo, olhos, pele, traços marcantes, estilo);
  seção "Usar este influencer em".
- Em "Meus influencers" dá para reaproveitar o mesmo avatar trocando roupa ou cenário. Usos citados: vender
  sem mostrar o rosto, TikTok Shop, nichos (saúde feminina, relacionamento). O vídeo desaconselha "black".
- **Implementação sugerida**: tabela `influencers` (`user_id, name, niche, bio, age, gender, dna jsonb,
  cover_url`) + `generations` com `content.influencer_id`; consistência de rosto mandando 2–4 imagens-base
  do avatar em cada geração (mesmo método do Fotos Pro); "DNA" gerado por análise de imagem.

### 8.5 Fase 7 — Vídeos
- "Gerar vídeo com IA — Powered by **Google Veo 3 + ElevenLabs**". Assistente: **Modo → Conteúdo → Estilo →
  Formato → Voz & Som → Revisar**.
  - Modo ("Como você quer criar?"): **Texto → Vídeo** (descreva e a IA cria), **Influencer IA** (use seu
    influencer salvo), **Imagem → Vídeo** (anima uma foto), **UGC** (estilo conteúdo de usuário),
    **Storyboard** (vários clipes em sequência).
  - Estilo visual: Cinematográfico (look de cinema, lentes anamórficas), Hiper-realista (como filmagem real
    de câmera), UGC/Vlog (casual, mão livre, autêntico), Comercial (produto destacado, luz de estúdio),
    Cyberpunk (neon, futuro, alto contraste), Sonhador (soft, etéreo, slow motion), Documentário
    (observacional, naturalista).
- Tela "Criando seu vídeo — Iniciando... Progresso" com aviso "Veo 3 gera áudio nativo: sons ambientes e até
  diálogos".
- Resultado: título (ex.: "Ela sorrindo"), resumo "9:16 · 1× 8s · realista", player 9:16, **Baixar**; abas
  **Info / Refinar / Estender / Variar**; **Roteiro** com "Gerar com IA" (contador de caracteres), Idioma
  (Português...), **Emoção** (Neutro, Animado, Sério, Sussurro, Dramático, Alegre, Triste), **Voz** (Sarah,
  Laura, Alice, Lily, Matilda, Jessica, George, Charlie... com origem — Americana, Britânica, Australiana — e
  descrição, botão ouvir).
- Seletor de modelo mostra Gemini 2.5 Flash nessa tela.
- **Implementação sugerida**: Veo via Gemini API (`generateVideos`, operação assíncrona — consultar status por
  polling; a função inicia e outra consulta), ElevenLabs TTS para voz quando necessário; salvar MP4 no
  Storage; custo alto (20 créditos padrão) — confirmar custo real por segundo do Veo. Precisa de
  `ELEVENLABS_API_KEY`.

### 8.6 Fase 8 — Slides ("Slides Dopaminérgicos")
- Aparece no menu e na oferta: "Transforma conteúdos, aulas, webinars e apresentações em telas que prendem os
  olhos até o último slide. Como monetizar: venda apresentações ou aumente retenção em aulas e VSLs próprias."
  **Não foi demonstrado nos vídeos** — especificar com o usuário. Hoje `coming_soon = true`.
- Sugestão: reaproveitar o motor do Carrossel em 16:9 com geração de roteiro por IA e exportar PDF/PPTX.

### 8.7 Itens fora das fases (citados e ainda não feitos)
- **Projetos** e **Marca** (kit de marca do usuário) — no menu como "Em breve".
- **Dashboard para o cliente final / painel admin** — feitos na Fase 1 (bônus da oferta).
- **Página de vendas white label** (bônus da oferta): calculadora de ganhos com slider de clientes
  (400 × R$ 47 = R$ 18.800; + 50 upgrades × R$ 97 = R$ 4.850; total R$ 23.650), "Mecanismo de LTV" (entra
  por R$ 47 → sobe para R$ 97 → renova todo mês), lista de bônus, FAQ ("Vou pagar comissão/royalties?",
  "Isso é renda automática?", "Por que alguém compraria a minha versão?", "Não sei programar, consigo?",
  "Preciso abandonar meu produto?", "Como a plataforma usa IA?", "Posso vender só uma ferramenta?", "E se eu
  montar sozinho no...?"). Opcional.
- **Integração nativa Doppus** e verificação de assinatura do Stripe (hoje via provedor "outro").
- Validação do `hottok` da Hotmart (hoje só o token na URL).

---

## 9. Pendências, riscos e cuidados conhecidos

- **Geração real ainda não testada** (Fases 2 e 3): depende do deploy das funções e das chaves (seção 4).
  Pontos que podem precisar de ajuste no 1º teste: ID `gemini-3-pro-image-preview` (pode ter mudado —
  trocar via `MODEL_NANO_BANANA_PRO`), formato de resposta de imagem do Gemini (`inlineData`), verificação de
  organização da OpenAI, cota/faturamento do Google.
- **Custo real por geração** (para precificar créditos): o vídeo estimou ~R$ 0,80 por imagem 4K e citou US$ 300
  grátis do Google Cloud — números do vendedor, a confirmar.
- **Timeout das Edge Functions** (150 s no plano Free): imagens levam 10–40 s; vídeos (Veo) precisarão de
  fluxo assíncrono.
- **Tamanho do corpo da chamada**: até 4 fotos + referência + produto + logo em base64 (reduzidas a 1280 px)
  — se der erro de tamanho, reduzir para 1024 px em `src/lib/images.ts` ou subir para o Storage antes.
- **Bucket `generations` é público** (links com UUID). Se precisar de privacidade, trocar para URLs assinadas.
- **"Confirm email" desligado** e **repositório público** — corrigir antes de vender (4.6).
- **SMTP padrão do Supabase** tem limite baixo — configurar SMTP próprio para convites e senhas.
- **Aviso do ESLint** em `src/state/app.tsx` (`react-refresh/only-export-components`): só afeta o
  recarregamento automático em desenvolvimento (causa "useApp fora do AppProvider" no console após editar
  arquivos). Pode ser resolvido separando o hook `useApp` em outro arquivo.
- **Aviso de tamanho do bundle** (> 500 kB) no build — opcional dividir com `import()` dinâmico.
- **Modo demonstração** guarda tudo no localStorage (limite ~5 MB; imagens simuladas são JPEG pequenos). Para
  zerar: limpar os dados do site no navegador.
- **Integração Vercel↔Supabase** criou variáveis `NEXT_PUBLIC_*` que o app ignora; confirmar que ela não
  criou um segundo projeto Supabase vazio (se criou, pode apagar).
- **Projeto Vercel duplicado** "hubia" — apagar.

---

## 10. Como testar

- **Banco**: `npm run test:sql` (PGlite com auth/storage simulados; 29 verificações: admin automático, grátis,
  bloqueio na 3ª geração, créditos do Premium, desconto, estorno, sem créditos, BYOK sem custo, cliente não
  se dá créditos, não lê chave cifrada, não altera custo, só vê o próprio perfil, admin vê todos, receita,
  curtidas). Rodar sempre que mexer nas migrações.
- **Funções**: `npm run check:functions` (TypeScript no Deno).
- **App**: `npm run build` e `npm run lint`.
- **Navegador**: modo demonstração (sem `.env`) para telas e fluxos; com `.env` para o real. Fluxos já testados
  em demo: cadastro admin/cliente, cadeado e grátis, troca de plano, créditos, lote com pausa/retomada após
  recarregar, 5 Mestres, editar, galeria/remix, thumbnails com link do YouTube e DNA, Fotos Pro com estilo,
  modo escuro, celular.
- **Supabase real (conferido em 22/10)**: tabelas e sementes instaladas; `grant_credits` negado ao público;
  site da Vercel com o Supabase no bundle; rota `/criativos` responde 200.

---

## 11. Histórico das sessões e decisões tomadas

**Sessão 1 (outro computador, usuário "gmedeiros")**: o usuário quis "copiar um sistema white label" com
permissão do produtor. Foram extraídos quadros dos 4 vídeos (ffmpeg via imageio-ffmpeg) e transcrito o áudio
(faster-whisper, modelo base). Gerado o `MAPA-DO-SISTEMA.md`. Disco C: daquele PC estava quase cheio (~90 MB).
O histórico foi exportado em `historico-conversa.zip`.

**Sessão 2 (este computador, usuário "isa19")**:
1. Leitura completa do zip: mapa, 4 transcrições, histórico da conversa anterior e revisão das 42 capturas de
   tela (adicionada a seção 9 "Complemento" no mapa).
2. Projeto criado em `C:\Users\isa19\Desktop\hub-ia` (a pasta temporária tinha caminho longo demais).
3. **Fase 1** construída e testada em demo. Defeito corrigido: selos sobrepondo o ícone nos cards do Dashboard.
4. **Fase 2** (Criativos). Defeito corrigido: lote salvo no navegador não era separado por usuário.
5. **Fase 3** (Thumbnails e Fotos Pro). Defeitos corrigidos: trocar de aba apagava o que foi preenchido; dados
   antigos do modo demo não recebiam os estilos novos.
6. **Supabase**: revisão do SQL encontrou 2 falhas de segurança, corrigidas e testadas — funções do servidor
   executáveis por qualquer usuário (PUBLIC; ex.: `grant_credits` permitiria se dar créditos) e coluna cifrada
   das chaves legível pelo navegador. Criado `supabase/SETUP-COMPLETO.sql`; usuário executou no projeto
   `sqvomkvubducwswmimqz`; Confirm email desligado; URLs configuradas.
7. **GitHub/Vercel**: repositório `giovannipinheirom/hubia` (commit inicial + commit "erro vercel" do usuário);
   material dos vídeos excluído do Git (`.gitignore`); `vercel.json` com rewrite; variáveis `VITE_` cadastradas
   e redeploy feito; site `hubia-sl4u.vercel.app` conectado.
8. Adicionados `npm run test:sql` e `npm run check:functions`; ESLint passou a ignorar `supabase/functions`.

**Sessão 3 (computador do usuário "gipin", 22/10/2026)**: projeto baixado como zip (sem Git) em
`C:\Users\gipin\OneDrive\Desktop\hubia-main\hubia-main`; `.env` criado, `npm install`, `docs/telas` e
`docs/transcricoes` colocados no lugar; build, lint, `test:sql` (29 OK) e `check:functions` passando. O PowerShell
bloqueia scripts `.ps1` → usado `npx.cmd`. Dono criou a conta admin e fez `supabase login`; 7 funções publicadas
com `--use-api`; `API_KEYS_SECRET`/`WEBHOOK_TOKEN` gerados em `secrets.local` e cadastrados junto com
`GOOGLE_API_KEY` (validada). Descoberto que o projeto Supabase está em us-east-1. Faturamento do Google
bloqueado (`OR_BACR2_59`) e sem cota grátis de imagem → decidido usar OpenAI para imagens. Modelos de texto
trocados de Gemini 2.5 para 3.8 Flash / 3.1 Pro (`_shared/ai.ts`, `catalog.ts`, `copy-masters`,
`analyze-thumbnail`) e as 4 funções de IA republicadas. Combinado: **construir todas as fases e rodar os testes
no site real no final** — os testes manuais ficam em `docs/TESTES-PENDENTES.md`. **Fase 4 construída**
(Robô de Copy + Assistente), funções `generate-copy` e `assistant-chat` publicadas, testada em demo no
navegador e com o Gemini real pelos módulos do servidor. Para testar em demo com `.env` presente: `.env.demo.local`
com as variáveis vazias e `vite --mode demo` (configuração `hubia-demo` em `.claude/launch.json` da pasta de cima).
**Fase 5 construída** (Páginas): migração `0004_paginas.sql` **aplicada no banco real pela CLI**
(`db query --linked -f`), conferida (tabela, coluna, permissões) e somada ao `SETUP-COMPLETO.sql`; função
`generate-page` publicada; 6 templates gerados; fluxo testado em demo (template → editor, chat, seções,
desfazer, publicar e abrir `/p/...`, criar do zero) e prompts testados com o Gemini real.
**Fase 6 construída** (Carrosséis): migração `0005_carrosseis.sql` aplicada no banco real e somada ao
`SETUP-COMPLETO.sql`; função `generate-carousel` publicada; dependências `html-to-image` e `jszip`; testado em
demo (templates, criar com IA, arrastar, auto-ajuste do texto, legenda, imagem de fundo, exportar PNG 1080×1350
e ZIP) e prompts com o Gemini real.
**Fase 7 construída** (Influencer IA + Vídeos): Veo 3.1 Preview desligado hoje → **Gemini Omni Flash**;
migração `0006_influencer_videos.sql` aplicada e somada ao `SETUP-COMPLETO.sql`; funções `generate-influencer` e
`generate-video` publicadas; teste real do Omni (vídeo de 8 s com áudio, 20 s, 360p) e de DNA + 2 fotos com o
mesmo rosto; fluxos testados em demo (inclusive em largura de celular). Custos de teste gastos na chave do
Google nesta sessão: ~US$ 1 (vídeo de teste + imagens + textos).
**Fase 8 construída** (Slides): motor do Carrossel em 16:9, 5 templates, roteiro com notas, Apresentar, PDF;
migração `0007_slides.sql` aplicada (Slides liberado) e somada ao `SETUP-COMPLETO.sql`; `generate-carousel`
republicada; dependência `jspdf`. **Todas as 8 fases estão construídas** — falta subir o código para o GitHub
(Vercel) e rodar `docs/TESTES-PENDENTES.md` no site real.

**Sessão 3, 23/10/2026 (continuação)**: preços e créditos redefinidos (migração `0008_precos.sql`); vídeos
presos em "gerando" corrigidos (o Omni recusa rosto de pessoa famosa; a tela agora mostra a falha). Decidida a
estratégia de tráfego: **um criativo por ferramenta, cliente leva só a ferramenta, o resto é upsell**. Feito o
funil (migração `0009_funil_ferramentas.sql`, aplicada no banco real e somada ao `SETUP-COMPLETO.sql`):
compra de ferramenta libera também os créditos dela, escada R$ 27 → R$ 37 → R$ 119, recargas, ofertas no
cadeado/teste grátis/início/loja, links com e-mail preenchido, proteção contra venda repetida e pendências do
funil no admin. `payment-webhook` republicada e testada de verdade (venda +100 créditos, repetição barrada,
estorno retira a ferramenta; dados de teste apagados depois).

**Preferências do usuário observadas**: comunica em português; quer fidelidade ao sistema original dos vídeos
("não resumir nada"); prefere fazer ele mesmo alguns commits; quer o passo a passo detalhado (onde clicar)
nas configurações de serviços externos.

**Sessão 4 (08/11/2026) — início do plano "Lança + Low Ticket OS"**: o documento-mãe agora é o PDF
"Plano — Lança + Low Ticket OS" (seções 1 a 14); resumo para o Claude em `CLAUDE.md`. Decisões do dono: plano de
topo entre R$ 110 e 297 (nome a definir), mineração 2x por semana (padrão: segunda e quinta), plano anual no Pix,
direção de arte da seção 12.2 aprovada. **A interface antiga não é mais referência**: só o back-end e a lógica das
ferramentas ficam; todas as telas são refeitas pelas seções 12 e 13. Pasta ligada ao Git (`origin/main` sem
diferença do zip).
**F0 (branch `fase-f0-preparar`)**, migração `0013_preparar_venda.sql` (**não aplicada no banco real**):
- Vídeo custa 8 créditos (só se ainda estiver no padrão de fábrica de 1 crédito); demo com `seedVersion 9`.
- Bucket `generations` **privado**. O banco continua guardando o link público ("canônico"); o navegador recebe links
  assinados de 12 h por um envoltório único (`src/lib/backend/signedStorage.ts`) que assina tudo o que o Backend
  devolve e desfaz a troca em tudo o que é salvo, então nenhum link que expira vai para o banco. As Edge Functions
  baixam arquivos do bucket com a chave de serviço (`storageRef`/`canonicalStorageUrl` em `_shared/supabase.ts`).
- Leitura: dono, admin e fotos de influencer público (ou da cópia dele). Testes novos em `npm run test:sql`.
- Imagens de páginas vão para o bucket público novo `page-assets` (a página publicada abre sem login). Páginas já
  publicadas que usem imagens antigas do bucket `generations` vão perder essas imagens quando a 0013 for aplicada:
  conferir antes no banco real (`select slug from pages where published and html like '%/generations/%'`).
- Ainda com o dono, no painel: religar Confirm email, domínio próprio + Site URL, SMTP próprio, rodar
  `docs/TESTES-PENDENTES.md` no site real e aplicar a 0013 + publicar as funções alteradas (`generate-influencer`,
  `generate-page` e todas que usam `_shared/runner.ts`).
**Fase D, primeira leva (branch `fase-d-sistema-visual`)**, migração `0014_marca_v2.sql` (**não aplicada no banco
real**): marca de fábrica nova (laranja #ff4d1a, Cabinet Grotesk, frase nova; só troca o que ainda está no padrão).
- Tokens em `src/index.css`: papel/grafite, escala modular 13–61 no lugar da do Tailwind, raios por função (4/10 px),
  sombras em camadas, `--dur-*` e `--ease-*-lanca`, `prefers-reduced-motion` (mantém spinners), ponte de contraste
  para as telas antigas (`.text-primary`, `.bg-brand` sem gradiente). Movimento em JS: `src/styles/motion.ts`.
- Fontes no app (`public/fonts`, `@fontsource`): Cabinet Grotesk, IBM Plex Sans, JetBrains Mono tabular. As fontes
  do Google ficaram só para o conteúdo de carrosséis/slides e não bloqueiam mais a primeira pintura.
- Refeitos do zero: `components/ui.tsx` (botão com peso, Odometer, TiltCard, Metric, abas com indicador contínuo,
  Modal em portal), ícones próprios (`components/ToolIcon.tsx`), menu, barra com paleta de comandos (Ctrl/⌘ K,
  `CommandPalette.tsx`), Início e assistente. Rotas sob demanda + `manualChunks`: sem aviso de pacote > 500 kB.
- Conferido no navegador (demo): Início nos temas claro e escuro, paleta, troca de tela, gaveta do celular (375 px,
  sem rolagem lateral). Corrigidos na conferência: modais presos dentro do cabeçalho (backdrop-filter) e texto
  borrado nos cards com 3D sempre ligado.
- Falta na D: refazer as demais telas (ferramentas, Biblioteca, Configurações, Admin, Login), folha de atalhos no
  "?", título da aba com o estado da geração, e a prova do 3D (lança e radar) medida num celular real.

**F1 — Radar, primeira parte (branch `fase-f1-radar`, a partir da fase D)**, migração `0015_radar.sql` (**não
aplicada no banco real**). Decisões do dono em 08/11: plano de topo **Pro, R$ 197/mês, 300 créditos**;
`familias_vivas` opcional; vista 3D numa etapa seguinte.
- Banco: `plans.radar`, plano `pro`, `has_radar()` (admin ou cliente ativo em plano com radar), `mining_runs`,
  `mining_snapshots` (único por data + `offer_key` = page_id + nome; link só da Biblioteca de Anúncios), view
  `radar_offers` com `security_invoker` (variação, %, nova, sumiu; nada derivado salvo) e `radar_status()` (data da
  última leitura, para todos). 15 testes novos em `npm run test:sql`.
- `src/lib/radar.ts`: leitura do CSV no contrato 14.6 (obrigatórias: data não futura, oferta, anunciante, page_id
  só dígitos, anuncios_ativos, link da Biblioteca; aspas, BOM e CRLF aceitos; erro por linha) e as contas do radar
  (mesmo cálculo da view, para o modo demo). Testes com Vitest: `npm test`. Exemplo em `docs/exemplos/radar-exemplo.csv`.
- Telas: Administração > Mineração (arrastar CSV, prévia com erros por linha, gravar com upsert, histórico),
  `/radar` (cards, filtros de nicho/período/eixo, gráfico SVG próprio com foco e leitura no cursor, tabela "o que
  subiu" com link da Biblioteca, aviso fixo de "contagem mínima"; sem o plano: radar desfocado com convite e a data),
  item no menu (cadeado sem o plano), paleta de comandos e bloco "Radar" no Início. Switch "Inclui o radar" no
  formulário de planos. Conferido no navegador (demo) como admin e como cliente do plano Teste.
- Falta na F1: (1) vista 3D do radar (fitas, alternar 2D/3D), medida no celular; (2) no repositório
  `directresponseos`, o passo novo da `context/automations/mineracao-diaria.md` que escreve
  `data/mining/snapshots.csv` neste formato e roda 2x por semana (segunda e quinta) — o repositório não está nesta
  máquina; (3) o botão "usar como base" entra com as ofertas (F2).

**F2 — A oferta no centro (branch `fase-f2-ofertas`, a partir da F1)**, migração `0016_ofertas.sql` (**não aplicada
no banco real**).
- Banco: `offers` (nome, fase, origem radar/zero, `radar_ref` com o retrato da linha do radar, `dna`, `economics`,
  `archived_at`; nada é apagado), `offer_events` (de, para, portão, checklist, nota) e `move_offer_phase()`, que muda
  a fase e grava o histórico numa operação só. O cliente não muda a fase direto nem grava histórico (permissão por
  coluna). Fase inicial: do radar = Análise; do zero = Modelagem. `generations.offer_id` criado (uso na F3).
  15 testes novos em `npm run test:sql`.
- Método em `src/lib/offerMethod.ts` (testado): 7 fases, portão de saída de cada fase pela tabela da seção 4
  (G1 Análise, G2 Modelagem, G3 Pré-lançamento, G4 Decisão; G5 = pós-mortem depois de Encerrada, na F6), recomendação
  do app sem decidir pelo cliente (passar com item em aberto exige o motivo; matar antes da Decisão também), DNA
  provisório (**alinhar com o `offer-dna.md` do OS**: produto, promessa, avatar, dor, desejo, mecanismo, consciência,
  ângulo, tom, provas, objeções, nicho) e economia (preço, bump, upsell, CPA máximo, orçamento).
- Telas: Minhas ofertas (lista e quadro por fase, arquivadas à parte), Página da oferta (trilho das fases com
  cerimônia do portão, "Passar para…" com o checklist, DNA e economia, oferta de referência, histórico, arquivar),
  "Usar como base" em cada linha do radar, bloco Ofertas no Início, item no menu e "Nova oferta" na paleta.
  O título do card continua no cabeçalho da oferta (View Transitions). Conferido no navegador (demo).
- Falta: as abas Análise, Criação, Pré-lançamento, Resultados, Decisões e Pós-mortem chegam com F3 a F6.

**F3 a F6 — as abas da oferta (branch `fase-f3-a-f6`, a partir da F2)**, migrações `0017_conhecimento`,
`0018_analise`, `0019_resultados` e `0020_aprendizado` (**nenhuma aplicada no banco real**) e três Edge Functions
novas (**não publicadas**): `analyze-offer`, `build-offer` e `advise`.
- Ações de IA do método (análise, modelagem, consultor) em `tools` com `kind = 'action'`: passam por
  `start_generation` (cobrança e estorno), 1 crédito cada, não aparecem como ferramenta. Análise e modelagem do
  Básico para cima; consultor do Premium para cima (seção 8). Custo e liga/desliga em Administração > Base de
  conhecimento.
- F3: `_shared/offerContext.ts` monta o contexto da oferta (DNA, padrões do cliente e globais, base de conhecimento)
  e liga a geração à oferta (`offer_id`) e à hipótese. As 9 ferramentas passam a oferta; no navegador, a "oferta
  ativa" (`state/activeOffer.ts` + envoltório em `lib/backend/index.ts`) injeta `offer_id`/`hypothesis` sozinha
  quando a ferramenta é aberta com `?oferta=<id>` (banner com a hipótese). O Robô de Copy já abre com o briefing do
  DNA. `knowledge_docs` com 3 textos iniciais do método (**substituir pelo conteúdo das skills do OS**, conferindo
  LICENSE/PROVENANCE de cada uma) e `hypotheses`.
- F4: aba Análise (desmonte com etiquetas VISTO / INFERIDO / FALTA DADO, G1, confiança) e Modelagem com IA dentro da
  aba DNA (proposta + Offer Gate G2, "Aplicar ao DNA" para revisar e salvar).
- F5: `supabase/functions/_shared/economics.ts` (seção 14.8; o mesmo arquivo no app e no servidor, testado) e
  `src/lib/metricsCsv.ts` (CSV do Gerenciador e da Utmify com reconhecimento das colunas em português/inglês,
  números brasileiros, mapeamento corrigível). Abas Pré-lançamento (G3 salvo, pré-marca o modal), Resultados (testes,
  upload com upsert, métricas, lucro, por anúncio) e Decisões (consultor; sem dados suficientes responde "coletar mais
  dados" sem chamar a IA e sem cobrar; confiança < 50% vira coletar dados; decisão do cliente também).
  Parâmetros novos na economia da oferta: taxa %, taxa fixa, imposto, margem, mínimo de vendas e de gasto.
- F6: aba Pós-mortem (G5; cada linha de "funcionou"/"falhou" vira padrão) e tela Aprendizados (padrões do cliente e
  globais do admin, liga/desliga). Os padrões ligados entram nos prompts.
- `useApp` saiu de `state/app.tsx` para `state/appContext.ts` (acaba o erro "useApp fora do AppProvider" na recarga
  a quente). Lint agora sem nenhum aviso.
- Testes: 22 de banco novos (150 no total) e 13 unitários novos (22 no total). Conferido no navegador (demo): análise,
  modelagem, criativo gerado com a oferta e a hipótese, CSV do Gerenciador → métricas (conferidas à mão), consultor,
  pós-mortem → padrões; 8 abas sem rolagem lateral no celular.
- Para ligar de verdade: aplicar 0013 a 0020, publicar `analyze-offer`, `build-offer`, `advise` e todas as funções
  que usam `_shared/runner.ts` ou `offerContext.ts`, e testar uma análise e um consultor com a chave real.

**D (resto) e F7 — Lançar (branch `fase-d2-f7`, a partir da F3–F6)**, migração `0021_stripe_lgpd.sql` e funções
novas `stripe-webhook` e `stripe-portal` (**nada aplicado nem publicado**). Roteiro completo em `docs/PUBLICAR.md`.
- Telas antigas no padrão novo: Login (painel do método + aceite dos Termos/Privacidade no cadastro), Biblioteca,
  card de geração, cadeado, cabeçalho das ferramentas, Configurações (planos dizem o que liberam do método; portal
  do Stripe; "pago até"), Treinamentos, visão geral do Admin. Topos das ferramentas sem "herói + pílula + palavra
  colorida" (`components/ToolIntro.tsx`). Passada sistemática em 30 arquivos (rótulos em caixa alta, pílulas,
  brilhos, gradientes decorativos, palavras em gradiente, tamanhos fora da escala, chips coloridos).
- Teclado: `?` abre a folha de atalhos, `g` + letra navega; título da aba "Gerando (n) · ..." durante a IA.
- Radar 3D (`src/three/RadarRibbons.tsx`): fitas por oferta, alternância 2D/3D, sob demanda, sem WebGL fica no 2D.
- Landing nova (`/oferta`): título em HTML como primeira pintura, "lança forjada" em 3D (`src/three/SpearHero.tsx`,
  geometria em código; trocar por GLB do Blender quando existir) que se abre em 9 peças com o nome de cada
  ferramenta; trilho do método que acende com o scroll; ferramentas; planos (Pro em destaque); Termos e Privacidade.
  Textos padrão novos, sem promessa de faturamento. Pedaço `three` (~265 kB comprimido) só carrega no 3D.
- Stripe sem SDK: assinatura verificada (`_shared/stripe.ts`, testada), compra/renovação/cancelamento/estorno,
  evento repetido não libera duas vezes; vendas de todas as plataformas passam por `_shared/payments.ts`.
  Plano anual no Pix = produto com "meses = 12" (`grant_prepaid_plan`) e renovação diária `renew_prepaid_plans()`
  (agendar com pg_cron). Links de pagamento do Stripe recebem `prefilled_email`.
- LGPD: Termos de Uso e Política de Privacidade (`/termos`, `/privacidade`, **modelo a revisar com advogado; trocar
  os [INSERIR ...]**) e consentimento específico para fotos de rosto no Fotos Pro e no Influencer IA (no app e no
  servidor). Cliente não altera a validade do plano nem o cliente do Stripe (gatilho do perfil).
- Testes: 7 novos de banco (157 no total) e 5 unitários do Stripe (27 no total). Conferido no navegador (demo):
  landing (lança fechada e aberta, trilho, planos), radar 3D, Privacidade, consentimento de rosto como cliente,
  atalhos, Configurações e Login.

### 09/11/2026 — Landing do estudo de caso, primeira mineração e radar como instrumento
- Estudo de caso das dores do produtor low ticket (doc no Claude Docs). Landing: headline "Saiba se a oferta paga a
  conta antes de queimar o próximo real", Método dos Portões reescrito e só dois planos (Básico como "Essencial" e
  Pro), escolhidos em Administração > Landing page (`plan_ids`, `plan_labels`, `landingPlans()`).
- Primeira mineração em produção (08/11, 6 ofertas). Código publicado no repositório `Lanca` (main) e na Vercel.
- Correção: textos `sr-only` esticavam a página além da janela (rolagem dupla); a área de rolagem agora é `relative`.
- Branch `fase-d3-radar-instrumento`: o radar troca a tabela e os três cartões por um painel de sinal (seções 12 e
  13): linha de leitura em mono, cada oferta com sinal em uma palavra (`radarSignal`: subindo, caindo, estável,
  nova, sumiu, em teste, 1ª leitura), histórico, medidor de marcas (`meterFill`) e fatos só quando existem; o
  laranja acende só em "subindo" e "nova"; ações (Modelar, Biblioteca) aparecem no foco ou ao passar o mouse; o
  gráfico só aparece a partir da 2ª mineração; próxima leitura prevista (`nextMiningDate`, segunda e quinta).
- Branch `fase-d4-landing-video`: landing com (1) **vídeo em código** logo abaixo da hero (`components/landing/
  ProductFilm.tsx`): a tela do app montada com os componentes reais (RadarBoard, PhaseRail, Button) e o mesmo
  cálculo de economia, animada com Motion numa linha do tempo de 23 s em 4 capítulos (radar → modelagem → economia
  → decisão), cursor que clica, legenda sincronizada, pausa fora da tela, sem autoplay com "menos movimento"; radar
  com dados reais de 08/11, oferta e vendas de exemplo (avisado na tela); (2) **calculadora aberta** sem cadastro
  (`OfferCalculator`, `landingCalc.ts` com testes): preço, bump, upsell, plataforma e imposto → CPA máximo, ROAS de
  empate e quanto bump e upsell somam. Taxas Hotmart 9,9% + R$ 2,49 e Kiwify 8,99% + R$ 2,49 (out/2026, terceiros).
  Pendência: `ECON_DEFAULTS.taxa_fixa` ainda é R$ 1,00 (tabela antiga da Hotmart) no app e no consultor.
- Landing passa a ser **clara** (tema papel, pedido do Giovanni): sai o grafite forçado e as cores fixas viram tokens
  (`bg-bg`, `text-fg`, `border-line`...), então vídeo, calculadora e 3D seguem o tema e a marca. O vídeo ganhou o
  capítulo **Ferramentas** (as 9 com o DNA da oferta; Copies gera três textos ligados às hipóteses H1 a H3).
- Landing refocada em ferramentas, organização e mineração (pedido do Giovanni): **sai a calculadora** (e
  `landingCalc.ts`); o vídeo troca o capítulo Economia por **Organização** (ofertas no trilho de fases); textos
  padrão da hero e do mecanismo sem foco em cálculo. Nova seção **Ferramentas** (`ToolReels.tsx`): um vídeo curto
  em código (Motion) para cada uma das 9, em loop só quando visível, parado com "menos movimento". Landing em
  **preto e branco** (o destaque vira a cor do texto, `MONO_ROUND` no topo de Landing.tsx) e **botões em pílula**;
  vale só na landing, o app segue a marca e os raios do tema.
- Landing, rodada de 09/11 à tarde: sem a seção de VSL (os campos seguem no admin, sem uso); seções surgem ao rolar
  (`Reveal`); lança 3D imponente (aço escuro polido, ponta espelhada, entrada voando e girando, giro contínuo,
  sombra no chão, só desenha com o herói na tela); vídeo abre com **Mineração** (câmera aproxima num gráfico
  ilustrativo de 6 produtos subindo a cada leitura); vídeos das ferramentas viram miniaturas das **telas reais**
  (mesmos campos, botão de gerar, resultado; criativos reais); seção "Do criativo à página" no estilo Notion
  (`FeatureDuo`: criativo real + o modelo real de página Jardinagem rolando); **carrossel infinito** com 7 criativos
  reais gerados na plataforma (`public/landing/criativos`). Duas imagens enviadas (Einstein e o menino de "Esqueceram
  de Mim") ficaram de fora por direito de imagem.

### 09/11/2026 — Editor de Vídeo (10ª ferramenta), branch `fase-f8-editor`
- Editor no estilo CapCut, enxuto, para os criativos (`src/tools/editor/`): roda inteiro no navegador, sem IA e sem
  créditos. Linha do tempo com faixas de texto (linhas automáticas quando se sobrepõem), vídeo (trechos em sequência)
  e áudio; arrastar, aparar pelas bordas, dividir (S), excluir, encaixe nos vizinhos e no cursor, zoom; desfazer e
  refazer; velocidade 0,5–2x, volume, preencher/caber, zoom, 6 filtros, entrada (corte, fade, zoom) e Ken Burns em
  imagem; textos em 4 estilos de anúncio (Título, Legenda, Destaque, Chamada) com 4 animações, arrastáveis na prévia;
  música com entrada e saída suaves; formatos 9:16, 4:5, 1:1 e 16:9; mídia do computador (arrastar e soltar) ou da
  Biblioteca (vídeos e criativos gerados). Exporta em tempo real (canvas + WebAudio + MediaRecorder): MP4 quando o
  navegador grava MP4, senão WebM, com lado maior de 1280 px.
- Modelo da linha do tempo em funções puras com 12 testes (`model.test.ts`).
- Migração **0022_editor.sql** (ferramenta `editor`, custo 0, nos planos pagos, fora do Teste) e testes SQL. **Ainda
  não aplicada em produção.** Demonstração: seedVersion 13.
- Pendências: salvar o vídeo exportado na Biblioteca (hoje só baixa), legenda automática pela fala (precisa de IA no
  servidor), transição cruzada entre trechos, guardar o projeto para continuar depois.

**Sessão de 10/11/2026 — interface reconstruída no padrão Apple (branch `claude/stoic-ramanujan-qatbn5`)**:
pedido do Giovanni: deixar a interface o mais parecida possível com o design da Apple. **Substitui a direção de arte
das seções 12.2 e 13 do plano** (grafite/papel, laranja, Cabinet Grotesk); o resumo novo está em `CLAUDE.md`.
- Tokens (`src/index.css`): fundo #F5F5F7, superfícies brancas, texto #1D1D1F, azul de ação #0071E3, tema escuro em
  preto/#1C1C1E, cores de estado do sistema, raios 10/18/28 px e cápsulas, sombras difusas, materiais translúcidos
  (`.glass`, `.glass-bar`), curva de movimento da Apple, escala tipográfica 12–80.
- Fontes: fonte do sistema (San Francisco) nos aparelhos Apple e Inter (`@fontsource-variable/inter`) nos outros;
  saíram IBM Plex Sans e JetBrains Mono. Números continuam tabulares, agora na família da interface. Cabinet Grotesk
  fica só como opção de título do white label.
- Componentes base (`ui.tsx`): botões em cápsula, campos de 10 px com anel de foco azul, etiquetas em cápsula,
  interruptor do iOS, seletor segmentado no lugar das abas, modal como folha (sobe de baixo no celular), estado
  vazio centrado, menu de escolha no estilo do macOS.
- Casca: menu lateral no estilo do macOS (seleção cinza, ícones no azul), barra superior translúcida, busca cinza,
  avatar redondo, menus translúcidos, paleta de comandos no estilo Spotlight.
- Telas: login em coluna centrada, trilho de fases com nós redondos, rótulos sem maiúsculas, chips em cápsula; as
  demais herdaram dos tokens e dos componentes.
- Landing (`/oferta`): página de produto (barra fina translúcida, títulos centrados, seções branco/cinza, blocos de
  28 px, planos em cartões, botão azul e link com seta). Saiu o modo preto e branco forçado.
- Migração **0023_marca_apple.sql** (padrões de fábrica: #0071e3 e fonte "Inter" = fonte do sistema; só troca o que
  ainda estava no padrão) com teste, e `SETUP-COMPLETO.sql` atualizado. **Ainda não aplicada em produção.**
  Demonstração: seedVersion 14.
- Pendências: revisar a fundo, com dados reais, as telas internas das ferramentas (editores de carrossel, página e
  vídeo) e as miniaturas animadas da landing, que herdaram o visual novo pelos tokens mas não foram redesenhadas
  peça a peça; medir o orçamento de performance (12.6) na Vercel.
- Ajustes pedidos depois (mesmo dia): o Início perdeu a saudação ("Boa noite, nome") e a faixa de contadores
  (créditos, gerações, ferramentas, plano) e passa a abrir com o **gráfico da mineração** (`RadarMiningPanel`:
  anúncios ativos por leitura das 6 ofertas que mais subiram, mesma regra de acesso do radar; bloqueado mostra o
  convite do plano de topo; com menos de duas minerações, um aviso). Na landing, a lança 3D passou para uma camada
  **atrás** do título e do subtítulo, ocupando a hero inteira, com o mesmo arremesso no scroll.

**Marca antiga no site publicado (10/11/2026).** O código da interface Apple estava todo na `main`, mas o banco de
produção ainda guardava a marca de fábrica antiga (laranja `#FF4D1A` + Cabinet Grotesk) porque a migração 0023 não
rodou; o app aplica o que vem do banco, então botões e títulos saíam no visual antigo. Agora a leitura da marca
(`upgradeFactoryBranding`, em `seed.ts`, com teste) troca só esses valores de fábrica antigos pelos atuais, no modo
real e no de demonstração. A 0023 continua pendente em produção (com confirmação do Giovanni) para gravar no banco.

**Marca escura no modo real (10/11/2026).** No modo real a cor principal vem da tabela `branding`; no banco do
Giovanni ela é um preto/grafite escolhido no admin (não é padrão de fábrica, então nem a 0023 nem
`upgradeFactoryBranding` mexem). Resultado: botões e links pretos no lugar do azul e, no escuro, sumindo. Agora:
- `src/lib/brandColor.ts` (com teste): no tema escuro, uma marca abaixo de 3:1 contra o preto é clareada até 4,5:1
  (`--brand-primary-dark`); o CSS escolhe `--primary` por tema.
- Administração > Marca ganhou "Usar as cores de fábrica" (azul `#0071E3` e fonte do sistema; salva ao clicar em
  Salvar marca). Para a interface ficar igual à do modo demonstração, use esse botão e salve.

**Abas, como num navegador (11/11/2026).** Logo abaixo da barra do topo há uma linha de abas no estilo do Safari:
cada tela aberta vira uma aba (abrir de novo a mesma tela só foca a aba e guarda a busca, ex. `?aba=plano`);
clique volta para ela, o x ou o botão do meio do mouse fecha (vai para a vizinha), Alt + clique no x fecha as outras.
Até 10 abas (passando disso, fecha a usada há mais tempo); a página de oferta dá o nome da oferta à aba
(`useTabTitle`). Ficam guardadas no navegador de cada pessoa (`hubia-tabs:<usuário>`), escondidas no celular.
Lógica pura em `src/lib/tabs.ts` (com teste); estado em `src/state/tabs.tsx`; faixa em
`src/components/layout/TabStrip.tsx`.

**Estudo de caso com criadores solo low ticket (11/11/2026).** Achados: a compra vem de escolher melhor a oferta
(6 de 10), saída genérica destrói confiança (8 de 10) e preço sem tradução trava antes da avaliação (10 de 10).
Aplicado na landing:
- Hero reposicionada (padrão em `LANDING_DEFAULTS`): "Escolha a oferta certa antes de gastar no Meta"; a geração
  vem como consequência. Se o admin já salvou outro título em Administração > Landing page, vale o salvo.
- Planos: crédito traduzido em entregas pelo custo real de cada ferramenta (`creditNote`, `creditExamplesText`,
  com teste) e o que o plano não tem fica escrito ("Sem o radar de ofertas").
Decisões em aberto (do Giovanni): radar no plano de entrada (o estudo diz que plano barato sem o núcleo vira
"isca"), demonstração real de ponta a ponta na landing e exportação dos materiais.

**Radar no plano principal (11/11/2026, decisão do Giovanni).** Migração `0024_radar_no_premium.sql`: o Premium
(R$ 119, o plano de destaque) passa a ter o radar inteiro; o Pro continua com radar e vende volume (300 créditos).
Só troca descrições que ainda estão no texto de fábrica. A landing mostra por padrão Essencial + Premium, com o
selo "Recomendado" no plano de destaque; textos de "plano de topo" agora usam o nome do plano mais barato com radar.
Pendente: aplicar a 0024 em produção (com confirmação) ou ligar o "Radar" do Premium em Administração > Planos.

**Estudo de caso aplicado no produto (11/11/2026).**
- **Por que esta oferta (radar):** `radarWhy` em `src/lib/radar.ts` (com teste) lê só o que foi medido (subidas
  seguidas, variação, anúncios ativos, famílias, criativos novos, idade) e marca cada motivo como fato, hipótese
  ou alerta. Cada oferta mostra a leitura ("Vale olhar agora", "Acompanhar", "Esfriando", "Fora do ar") e abre a
  lista. "Modelar" virou "Começar esta oferta".
- **Contra a saída genérica:** `supabase/functions/_shared/style.ts` entra nos prompts de copy, página, carrossel,
  slides e no contexto da oferta (frases proibidas, detalhe concreto, nada inventado). O DNA ganhou "Sua voz"
  (exemplos reais; não conta para a ficha completa). A copy mostra de onde veio (oferta, ângulo, voz; gravado em
  `content.origem` pelo runner) e marca frases prontas com a dica de troca (`src/lib/genericity.ts`, com teste).
  Publicar as Edge Functions depende do Giovanni.
- **Exportar sem prender:** `src/lib/exportKit.ts` (com teste). Radar em CSV com a leitura; Biblioteca, lote de
  criativos e páginas em .zip; "Baixar kit" na oferta (ficha em Markdown + peças); copy em .txt e "Copiar para o
  Meta" (texto principal, títulos, descrições).
- **Primeira semana:** `src/lib/firstWeek.ts` (com teste) e `components/FirstWeek.tsx` no Início: radar → DNA →
  primeiro anúncio → no ar → números, com "faltam N passos para o primeiro anúncio no ar".
- **Landing:** o vídeo passou de 6 para 10 capítulos (radar com o porquê, DNA com Sua voz, copy com a origem,
  criativos reais gerados no app, página real, Editor de Vídeo, no ar com kit e copy para o Meta, decisão) e
  ganhou o bloco "Encaixa no que você já usa".

**Radar também no Básico (11/11/2026, decisão do Giovanni).** Migração `0025_radar_no_basico.sql`: o Básico
(R$ 37) ganha o radar inteiro; os planos pagos se diferenciam por créditos (30 / 100 / 300). Só o plano Teste
fica sem o radar. Pendente em produção: rodar a 0024 e a 0025 (com confirmação) ou ligar o "Radar" do Básico e do
Premium em Administração > Planos.

## Entrada "Lança Radar" (briefing de 12/11/2026)
Visual continua o padrão Apple (decisão do Giovanni); Stripe em modo teste até a confirmação para o live.

**Etapa 1 — planos e cancelamento.**
- `supabase/functions/_shared/pricing.ts` é a fonte única dos preços e limites (o app importa por
  `src/lib/pricing.ts`): Radar R$ 47 ou R$ 397/ano com trial de 3 dias, Pro R$ 197 (1º mês R$ 97 no upsell),
  20 créditos R$ 27, bump R$ 27, vídeo grátis até 15 s em 9:16, garantia de 7 dias.
- Migração `0026_lanca_radar.sql`: plano `radar` (radar inteiro, sem ferramentas liberadas, `credits_unlock`:
  depois do uso grátis, créditos avulsos liberam a ferramenta), Pro com os textos do briefing, Básico e Premium
  fora da venda (assinantes continuam), Vídeos/Análise/Modelagem com 1 uso grátis, pacote de 20 créditos e a
  troca de "assinatura mental" por "assinatura mensal" em planos, ferramentas, pacotes e landing. Se o termo
  estiver no Stripe (descrição do produto), corrigir lá à mão.
- Migração `0027_cancelar_assinatura.sql` + função `cancel-subscription`: Configurações > Plano > "Cancelar
  assinatura" marca `cancel_at_period_end` no Stripe e mostra "Seu acesso continua até DD/MM". Motivo opcional.
- Atenção: o plano Teste (cadastro grátis) também tem 1 uso de cada ferramenta, como antes. Se o uso grátis deve
  ser só de quem paga a Entrada, falta decidir.

**Etapa 2 — medição.**
- Migração `0028_medicao.sql`: tabela `events` (o cliente só grava os próprios, ninguém além do admin lê),
  `profiles.attribution` (UTM e fbclid do primeiro toque, limpos no servidor) e `profiles.heard_from` ("Como você
  conheceu?", só valores da lista). Cadastro tem o campo novo.
- Pixel (`src/lib/track.ts`, `components/Measurement.tsx`): só com `VITE_META_PIXEL_ID` e depois do aceite dos
  cookies (LGPD). PageView em toda tela, ViewContent na landing, InitiateCheckout nos botões de compra; Purchase
  na página /obrigado entra na Etapa 5 com o id da sessão como event_id.
- API de Conversões (`_shared/meta.ts`, com teste): o `stripe-webhook` manda Purchase (com valor) ou StartTrial
  (trial sem cobrança) no checkout, e Purchase na primeira cobrança depois do trial; uma vez por event_id,
  registrado em `events` (meta_purchase / meta_start_trial). Segredos: META_PIXEL_ID, META_CAPI_TOKEN.
- Eventos de produto: radar_offer_started, csv_uploaded, decision_generated, onboarding_step_completed,
  cancel_requested (com o motivo). tool_free_use_consumed, lock_screen_viewed, upgrade_* entram nas etapas 3 e 5.
- Falta para o aceite "compra de teste aparece deduplicada no Gerenciador de Eventos": o ID do Pixel e o token,
  e o checkout da Etapa 5.

**Etapa 3 — 1 uso grátis por ferramenta e cadeado.**
- Migração `0029_uso_gratis_atomico.sql`: `start_generation` trava o perfil antes de contar o uso grátis (clique
  duplo não gera dois grátis) e grava `tool_free_use_consumed` na mesma transação; Editor de Vídeo liberado no
  Radar (não conta como uso). Cadeado responde 402 com `code: TOOL_LOCKED`.
- Uso grátis no melhor modelo (`modelFor` em `_shared/ai.ts`; `FREE_USE_IMAGE_MODEL`/`FREE_USE_TEXT_MODEL`,
  padrão Nano Banana Pro e Gemini Pro). Vídeo grátis: só vídeo novo, 9:16, até 15 s (`pricing.ts`).
- Interface: selo "1 grátis" no menu, faixa "Você tem 1 uso grátis desta ferramenta", cadeado do Radar com o
  resultado primeiro, "Gostou? Libere ilimitado no Pro", botão "Liberar no Pro — 1º mês R$ 97" e "Comprar 20
  créditos por R$ 27" (quando o pacote tem link). Eventos lock_screen_viewed e upgrade_clicked. O botão do Pro
  vai para o link do plano até a Etapa 5 trocar pelo upgrade de 1 clique.

**Etapa 4 — landing de resposta direta.** `/oferta` nas 11 seções do briefing, com um preço só (o do Lança Radar,
lido do banco): herói com o gráfico do radar lendo leitura a leitura (`components/landing/HeroRadar.tsx`,
ilustrativo e avisado), a dor, o radar com o porquê (dados reais de 08/11, anunciantes ocultos e sem o link da
Biblioteca; "Começar esta oferta" leva ao checkout), Método dos Portões, decisão com dados (exemplo avisado),
bônus com as ferramentas ("1 grátis" / "ilimitado no Pro") e os estilos do Robô de Copy, prova (o vídeo do fluxo,
carregado sob demanda, e os criativos), oferta (R$ 47/mês ou R$ 397/ano, economia calculada), garantia, FAQ e a
chamada final. Botão fixo no rodapé do celular a partir do radar. A lança 3D e a tabela de planos saíram (o
three.js não carrega mais na landing). Lighthouse mobile no build: desempenho 90, acessibilidade 96.
Os botões vão para o link do admin, o link de compra do Radar ou o cadastro com `?plano=radar`; a Etapa 5 troca
pelo checkout com trial. Teste A/B do título (variante "Lance sua próxima oferta low ticket em 1 dia") fica para
depois do Pixel funcionar.

**Etapa 5 — checkout de resposta direta (Stripe, modo teste).**
- `/assinar` (`src/pages/Checkout.tsx`): mensal (trial de 3 dias com cartão) ou anual (pagamento único; Pix com
  `STRIPE_PIX_ENABLED=true`), e o order bump como checkbox próprio, desmarcado (não depende de `optional_items`).
- Função `checkout` (publicar com `--no-verify-jwt`): `create` abre a sessão do Stripe (com fbp/fbc/URL no
  metadata para a API de Conversões), `session` alimenta o `/obrigado`, `upgrade` troca a assinatura Radar → Pro
  no mesmo item, encerra o trial e cobra o 1º mês com o cupom (R$ 100 off, uma vez; cria
  `lanca-pro-primeiro-mes` se não houver `STRIPE_COUPON_PRO_FIRST_MONTH`) sem pedir o cartão; `downsell` cobra os
  20 créditos off-session com o cartão salvo. Ambos com Idempotency-Key e liberação por `processSale` (sem duplicar).
- `/obrigado`: Pixel Purchase ou StartTrial com o id da sessão como event_id (igual ao do servidor), upsell
  "Comece no Pro: 1º mês por R$ 97", downsell "Ou leve 20 créditos por R$ 27" e o acesso (convite por e-mail
  para quem comprou sem conta, como já fazia o webhook). Anual vai direto ao downsell.
- Cadeado do Radar: com cliente Stripe, o upgrade e os créditos são de 1 clique ali mesmo.
- Migração `0030_checkout_kit.sql`: tipo de produto `kit` em Pagamentos; a venda cria na conta as 3 ofertas que
  mais subiram na última mineração (referência do radar e nicho; o DNA completo sai da Análise).
- Atalho do briefing: `VITE_CHECKOUT=link` manda os botões para o link de compra do plano (Kiwify etc.).

Para ligar no modo teste (Giovanni): no Stripe teste, criar os preços (Radar mensal R$ 47 recorrente, Radar anual
R$ 397 único, Pro R$ 197 recorrente, 20 créditos R$ 27 único, Kit R$ 27 único) e cadastrar cada `price_...` em
Administração > Pagamentos (provedor Stripe: plano radar; plano radar com 12 meses; plano pro; créditos 20; kit).
Secrets: STRIPE_SECRET_KEY (sk_test), STRIPE_WEBHOOK_SECRET, SITE_URL=https://lanca-nine.vercel.app. Publicar
`checkout` e `stripe-webhook` (ambos `--no-verify-jwt`). Conferir no teste se a conta cobra o bump junto com o
trial (item único na primeira fatura); se não cobrar, o bump vira um pagamento separado.

**Etapa 6 — onboarding guiado por 1 oferta.** O caminho do Início (`src/lib/firstWeek.ts`, com teste) segue o
briefing: oferta do radar → DNA (com Sua voz) → 1º criativo → copy → página → portão G1 → no ar, com "Faltam N
passos para o seu primeiro anúncio no ar". Os passos de ferramenta abrem com `?oferta=<id>`, então o uso grátis
de cada uma sai ligado à oferta e com o DNA no prompt. Nada a configurar antes do passo 1.

**Pendências da Entrada (dependem do Giovanni):** criar os preços no Stripe teste e cadastrar em Pagamentos;
secrets (Stripe, Meta Pixel/CAPI, SITE_URL); publicar as funções `checkout`, `cancel-subscription` e
`stripe-webhook` e rodar as migrações 0026 a 0030 (produção só com confirmação); `VITE_META_PIXEL_ID` na Vercel;
validar no teste se o bump é cobrado junto com o trial. Itens v1.1 (§8) não foram iniciados.

**Herói igual à 1ª cena do vídeo (13/11/2026, pedido do Giovanni).** O gráfico da mineração foi extraído para
`components/landing/MiningChart.tsx` (+ `miningData.ts`) e é o mesmo no vídeo e no herói (`HeroRadar.tsx`):
varredura leitura a leitura, etiquetas, área sob a linha que lidera e a câmera que aproxima e abre, em loop de
7 s com pausa no fim; parado no fim com "menos movimento".

**Mecanismo da página (13/11/2026).** O mecanismo é o sinal de escala, mostrado e não nomeado: abaixo do gráfico
do herói, "Quem mantém mais anúncios no ar a cada semana está, provavelmente, vendendo." (com a etiqueta de
hipótese). O "Método dos Portões" saiu da vitrine (sem sobretítulo, sem siglas no texto, "Fases" no menu); o nome
continua dentro do app. A seção do radar abre com "A oferta que mais ganhou anúncios esta semana", o mesmo ângulo
sugerido para os anúncios do próprio Lança. Se o admin salvou outro texto da seção em Administração > Landing
page, vale o salvo.

## Radar completo (16/11/2026)
O plano Lança Radar vende Início, Minhas ofertas, Radar, Aprendizados e Biblioteca; as ferramentas ficam como
upsell. O radar virou gestão:
- **As 3 da semana:** curadoria pronta (leitura forte, 7 dias ou mais, uma por nicho), com os números e o porquê.
- **Painéis:** Subindo, Entraram agora, Mais tempo no ar, Mais testadas, Esfriando, Sumiram, Todas (com contagem).
- **Filtros:** busca, nicho, período, "subindo há N leituras", idade, faixa de preço, mínimo de anúncios e
  ordenação por qualquer coluna; exportação da lista filtrada.
- **Página da oferta** (`/radar/<oferta>`): veredito, links (um anúncio, site de destino, todos os anúncios),
  8 indicadores (pico, alta desde que entrou, leituras subindo, mudanças de preço...), gráfico por métrica, o
  porquê com etiquetas, tabela leitura por leitura e as do mesmo nicho.
- **Minha lista:** salvar, status (acompanhando, testando, descartada) e nota; "Começar esta oferta" passa para
  testando. **Nichos:** total de anúncios por nicho, tendência e destaque. **Comparar:** 2 a 4 lado a lado.
- **Alertas:** o sino acende com mineração nova e lista o que mudou nas ofertas da Minha lista; aviso no topo do
  radar. E-mail fica para quando houver envio de e-mail no app.
- **Camada 2 (mínima):** colunas opcionais `link_anuncio` e `url_destino` no CSV (migração 0031); o CSV antigo
  continua valendo. Cálculos em `src/lib/radarInsights.ts` (com teste).

**Leitura de decisão e nichos de interesse (17/11/2026).**
- `decisionRead` (`radarInsights.ts`, com teste): o porquê no idioma de quem decide, sempre como hipótese. Em ordem:
  Saiu do ar, Cedo para concluir (<7 dias), Esfriando (−20% ou mais), Abaixo do pico (<60% do pico), Onda
  começando (≤21 dias, ≥20 anúncios e subindo), Escala consistente (3+ leituras subindo), Ainda testando (metade
  ou mais dos anúncios com <14 dias), Mercado provado (60+ dias, ≥20 anúncios, estável), Subindo, Acompanhar.
  Aparece nas 3 da semana, no painel e na página da oferta ("O que isso sugere").
- Migração `0032_nichos_interesse.sql`: `profiles.nichos_interesse` (até 20). O radar pede os nichos na primeira
  visita, põe esses nichos na frente das 3 da semana, tem o filtro "Só meus nichos", marca "seu" na tabela de
  nichos e o sino mostra o que mudou nos nichos escolhidos.

**Histórico real das minerações (17/11/2026).**
- `docs/exemplos/radar-historico-2026-11-16.csv`: o mega relatório de 16/11 em formato de CSV do radar, com 63 ofertas
  e 5 leituras (08/10, 11/10, 28/10, 08/11 e 16/11) e 127 linhas, incluindo o link do anúncio quando o relatório tinha.
  Só entraram números contados no relatório. Ficaram vazios os campos que o relatório não deu: idade e novos em 14 dias
  das leituras antigas, preço desconhecido e site de destino. Ficaram fora as páginas sem `page_id` (clones citados
  só pelo nome). Uma oferta que morreu não tem linha na leitura em que sumiu, e o radar a mostra como "saiu do ar".
- Quando uma progressão tem menos valores que as leituras, os valores foram colocados nas últimas leituras (ex.: Luiz
  Antônio 110 → 120 → 100 = 28/10, 08/11, 16/11).
- **Produção:** suba esse arquivo em Administração > Radar (é o mesmo contrato do CSV).
- **Demonstração:** o radar começa com esse histórico, carregado sob demanda num pedaço separado de 4 kB gzip. Só
  entra se ninguém subiu mineração naquela demonstração.
- Landing: a amostra do radar agora é a leitura de 16/11. A marcenaria lidera com 120 → 230 anúncios, e os
  anunciantes continuam ocultos.
- Teste novo: o CSV é lido sem erro, com 5 leituras; parábolas e galinhas aparecem como "saiu do ar"; e a marcenaria
  é a maior alta.

**Admin vendo como cliente do Radar (20/11/2026, pedido do Giovanni).** Na conta de admin, cada ferramenta de IA
libera 1 uso e depois mostra o cadeado do Lança Radar (o mesmo do cliente: resultado primeiro, Pro e 20 créditos).
Liga e desliga em "Ver como cliente Radar", no menu (seção Operação); faixa no topo com "Zerar os usos" e "Voltar ao
acesso de admin". Vem ligada na primeira vez. Conta só as gerações feitas depois de ligar ou zerar; o Editor de Vídeo
fica livre, como no plano Radar. É só na interface (`src/lib/radarPreview.ts`, com teste): o servidor continua tratando
o admin como admin, e na prévia os botões do cadeado não cobram, não abrem checkout e não gravam eventos.

**Interface com o radar no centro (20/11/2026, pedido do Giovanni: "enxuta e pouco intuitiva"; o que mais
incomodava era não saber o que fazer e faltar número da mineração).**
- **Início de quem tem o radar** (`components/radar/WeekHome.tsx`): "Mineração de seg., 16 de novembro" com a
  próxima leitura e o botão "Abrir o radar completo"; o passo a passo da primeira semana logo abaixo (o próximo
  passo); 5 números da leitura, cada um abrindo o seu painel (no ar, subindo, entraram, caíram >50%, saíram); aviso
  do que mudou na Minha lista; as 3 da semana; "Subindo agora" (8 linhas com anúncios, variação e o que sugere);
  "Nichos em alta" e "Minha lista"; o gráfico da mineração; "Levar para o anúncio" com as ferramentas em blocos
  pequenos; Ofertas e Assistente; Recentes só quando há gerações. Quem não tem o radar continua no Início de antes.
- **Menu por tarefa:** Início · Radar (Ofertas, Minha lista, Nichos) · Sua oferta (Minhas ofertas, Aprendizados,
  Biblioteca) · Criar com IA (recolhível, com "N grátis"; começa recolhido para o plano Radar e na prévia do admin,
  abre sozinho dentro de uma ferramenta, e a escolha fica salva) · Conta.
- **Radar pelo endereço:** `/radar?ver=lista|nichos|comparar` e `/radar?painel=novas|tempo|testadas|esfriando|sumiram|todas`.
- Conferido no navegador (demonstração) no computador, no celular e no tema escuro.

**Radar como a melhor tela do app (20/11/2026, pedido do Giovanni).**
- Correção: Ofertas, Minha lista e Nichos no menu já mudavam o endereço, mas o conteúdo ficava no fim da página
  (depois dos números, dos nichos e das 3 da semana), então o topo parecia igual. Agora o seletor Ofertas · Minha
  lista · Nichos · Comparar fica logo abaixo do título e cada item abre direto no seu conteúdo.
- As 3 da semana saíram da página do radar (estão no Início).
- Painéis em blocos grandes com ícone e contagem (o escolhido em azul); no celular, uma fileira que rola para o lado.
- Filtros num painel próprio: busca grande, ordenação e "Filtros" (com o número de filtros ligados); atalhos de um
  toque (Só meus nichos, Subindo há 2+ leituras, Até 7 dias no ar, Mais de 30 dias, 20+ anúncios, Até R$ 20) e
  "editar meus nichos"; "Filtros" abre os campos com rótulo (nicho, período, sequência, idade, preço, mínimo de
  anúncios); embaixo, quantas ofertas o painel mostra, o que ele significa, "Limpar filtros" e "Exportar CSV".

**Automação da mineração (20/11/2026, decisão do Giovanni): fica como está, com CSV.** Foram discutidos um robô
próprio na Biblioteca de Anúncios (fora do app; risco de termos de uso, bloqueio e manutenção), um fornecedor de dados
com API e uma entrada automática no app (`mining-ingest` com rascunho e publicação por checagens). Nada foi construído;
o admin continua subindo o CSV em Administração > Mineração, segunda e quinta.
