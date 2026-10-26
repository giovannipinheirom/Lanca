# Lança

Antes chamado Hub IA. Nome e ícone (raio, em `public/favicon.svg`) definidos em 26/10/2026; o nome se muda em Administração > Marca.

Plataforma SaaS white label de geração de conteúdo com IA: Criativos, Carrosséis, Vídeos, Thumbnails,
Páginas, Copies, Influencer IA, Fotos Pro e Slides, com planos, créditos, chave própria (BYOK) e painel admin.

**Para continuar o projeto (inclusive em outro computador), comece por [docs/PLANO-E-PROXIMOS-PASSOS.md](docs/PLANO-E-PROXIMOS-PASSOS.md)**:
estado de cada fase, contas e endereços, próximos passos em ordem e a especificação completa do que falta.

O levantamento completo do sistema está em [docs/MAPA-DO-SISTEMA.md](docs/MAPA-DO-SISTEMA.md). As capturas dos vídeos
de referência ficam em `docs/telas` e as transcrições em `docs/transcricoes`.

## Status das fases

| Fase | Conteúdo | Status |
|---|---|---|
| 1 | Login, layout, dashboard, biblioteca, planos e créditos, BYOK, admin, white label, pagamentos, treinamentos | **Pronta** |
| 2 | Criativos: clonar referência, galeria de modelos (remixar / usar como base), "5 Mestres da Copy", geração em lote com pausar/parar/retomar, editar com IA | **Pronta** |
| 3 | Thumbnails (clonar capa por link ou imagem com "DNA visual", buscar no YouTube, criar do zero) e Fotos Pro (estúdio com estilos prontos e painel "Refinar estúdio") | **Pronta** |
| 4 | Robô de Copy (assistente de 6 passos, ângulos da "Matriz", variações A/B, checklist, refinar, histórico) e chat do assistente do Dashboard | **Pronta** |
| 5 | Páginas: criar com IA (template, clonar por print/link, do zero), importar HTML, 6 templates prontos, editor visual (seções, texto com duplo clique, chat de edição com IA, código, desfazer), publicar em `/p/<endereço>` | **Pronta** |
| 6 | Carrosséis ("Fábrica de Carrosséis"): roteiro com IA em 5 templates, editor de slides (arrastar, redimensionar, texto que se ajusta, fundo, camadas, selo de autor, 5 formatos), imagens com IA, Legenda IA, exportar PNG/ZIP | **Pronta** |
| 7 | Influencer IA (avatar consistente com DNA, sessão de fotos, galeria, usar em criativo/carrossel/vídeo) e Vídeos (Gemini Omni Flash com áudio nativo: texto, influencer, imagem, UGC, storyboard; refinar, estender, variar) | **Pronta** |
| 8 | Slides ("Slides Dopaminérgicos"): motor do Carrossel em 16:9, 5 templates, roteiro por IA com notas do apresentador, modo Apresentar e exportação em PDF | **Pronta** |

## Rodar no computador

Requer Node 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra http://localhost:5173. **Sem o arquivo `.env`, o app roda em modo demonstração**: tudo fica salvo só no navegador,
e a primeira conta criada vira administradora. Serve para navegar e testar antes de conectar o Supabase.

## Conectar o Supabase (modo real)

1. Crie um projeto em https://supabase.com.
2. No **SQL Editor**, rode os arquivos de `supabase/migrations` em ordem (`0001_base.sql`, `0002_criativos.sql`, `0003_thumbs_fotos.sql`, `0004_paginas.sql`, `0005_carrosseis.sql`, `0006_influencer_videos.sql`, `0007_slides.sql`, `0008_precos.sql`) — ou o `supabase/SETUP-COMPLETO.sql`, que junta todos. Eles criam as tabelas, as regras de segurança, os planos, as ferramentas e a galeria de modelos.
3. Copie `.env.example` para `.env` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Project Settings > API).
4. Publique as Edge Functions com a [CLI do Supabase](https://supabase.com/docs/guides/cli):
   ```bash
   supabase link --project-ref SEU_PROJETO
   supabase functions deploy api-keys
   supabase functions deploy generate-creative
   supabase functions deploy copy-masters
   supabase functions deploy generate-image
   supabase functions deploy analyze-thumbnail
   supabase functions deploy youtube-search
   supabase functions deploy generate-copy
   supabase functions deploy assistant-chat
   supabase functions deploy generate-page
   supabase functions deploy generate-carousel
   supabase functions deploy generate-influencer
   supabase functions deploy generate-video
   supabase functions deploy payment-webhook --no-verify-jwt
   ```
5. Defina os segredos das funções (Project Settings > Edge Functions > Secrets):
   - `API_KEYS_SECRET`: texto aleatório com 32 caracteres ou mais. Ele cifra as chaves de API dos clientes; não troque depois de ter clientes.
   - `WEBHOOK_TOKEN`: texto aleatório que vai no endereço do webhook.
   - `GOOGLE_API_KEY` e `OPENAI_API_KEY`: as chaves da plataforma, usadas nos planos com créditos e nas gerações grátis.
   - `YOUTUBE_API_KEY`: chave da YouTube Data API v3 (Google Cloud, gratuita até a cota diária), usada só na aba "Buscar YouTube" das Thumbnails. Sem ela, o cliente ainda pode colar o link do vídeo.
   - Opcional: os IDs dos modelos de IA podem ser trocados sem mexer no código, ex.: `MODEL_NANO_BANANA_2`, `MODEL_NANO_BANANA_PRO`, `MODEL_GPT_IMAGE_2`, `MODEL_GEMINI_FLASH`, `MODEL_GEMINI_PRO`, `MODEL_VIDEO` (padrões em `supabase/functions/_shared/ai.ts`).
6. Crie sua conta no app. **O primeiro usuário cadastrado vira administrador.**
7. Em **Administração > Pagamentos**, cadastre seus produtos e copie o endereço do webhook para a Hotmart, Kiwify ou Ticto.
8. Em **Administração > Modelos**, envie as imagens dos criativos que vão aparecer na galeria (aba Modelos dos Criativos).

## Criativos (Fase 2)

- **Pontos de partida:** Selecionar modelo (galeria), Clonar (envia uma referência) ou Criar do zero.
- **Formulário:** copies (headline e sub-headline, várias por lote), fotos da pessoa (rosto fiel, até 4), produto e logo, elementos opcionais, formato (4:5, 9:16, 1:1) e variações por copy.
- **5 Mestres da Copy:** gera opções de título e subtítulo a partir do público (Avatar Research + revisão do comitê). Usa o modelo de texto escolhido na barra superior e não gasta créditos.
- **Lote:** gera um criativo por vez, com Pausar, Parar e Retomar. Se a aba fechar no meio, o lote reaparece como "Lote anterior interrompido". Sem créditos, sem acesso ou sem chave de API, o lote pausa e mostra o motivo.
- **Resultados:** Baixar, Salvar (vai para a Biblioteca), Editar (nova versão a partir de um pedido em texto) e Excluir.
- **Servidor:** `generate-creative` monta o prompt, chama Nano Banana (Gemini) ou GPT Image (OpenAI), guarda a imagem no Storage e devolve os créditos se a geração falhar. No modo demonstração as imagens são simuladas no navegador, sem IA.

## Planos e preços

| Plano | Preço | Créditos |
|---|---|---|
| Teste (antigo Free) | R$ 0 | 0 (teste grátis definido em cada ferramenta: 1 geração; Vídeos nenhuma) |
| Básico | R$ 37/mês | 30 por mês |
| Premium | R$ 119/mês | 100 por mês |

**1 crédito por uso de IA** (migração `0011_credito_por_uso.sql`): cada geração custa 1 crédito, e as ações extras (edição/seção de página com IA, Legenda IA, imagem dentro do carrossel ou slide) também custam 1. Os dois valores se ajustam por ferramenta em Administração > Ferramentas, que mostra o custo real estimado de cada uso e avisa "Prejuízo provável" quando o crédito vendido não cobre o custo (é o caso de Vídeos a 1 crédito).

Funil por ferramenta (migração `0009_funil_ferramentas.sql`): cada ferramenta também é vendida sozinha por **R$ 29/mês com 20 créditos** (valores da 0011). Quem compra recebe só ela e os créditos dela; as outras aparecem bloqueadas (com o teste grátis delas) e como oferta no cadeado, no início e em Configurações > Plano e créditos, junto com as **recargas** (20 por R$ 29, 60 por R$ 79, 200 por R$ 247). Tudo se ajusta em Administração > Ferramentas, > Planos e > Pagamentos (que mostra as pendências do funil). Passo a passo para configurar: plano, seção 7.1.

Landing page de vendas em `/oferta` (migração `0010_landing.sql`): headline, VSL e botão no topo, depois dor, mecanismo único e as ferramentas. VSL, textos, link do checkout e tempo para o botão aparecer se editam em Administração > Landing page.

Na renovação, o saldo volta ao limite mensal (plano + ferramentas compradas; não acumula). O raciocínio de custo está no plano (seção 7).

## Como funcionam acesso e créditos

- Cada plano define as ferramentas incluídas e se o cliente usa a **própria chave de API** (BYOK, sem gastar créditos) ou **créditos**.
- Uma ferramenta fora do plano aparece com cadeado. O cliente ganha as **gerações grátis** configuradas para ela e depois vê a oferta da compra avulsa (com os créditos inclusos) e o plano que libera tudo.
- A compra avulsa pelo webhook libera a ferramenta e soma os créditos inclusos dela. Na renovação (plano ou ferramenta), o saldo é completado até o limite mensal: o do plano mais o de cada ferramenta comprada.
- A função `start_generation` do banco confere o acesso, desconta os créditos e registra a geração de uma vez só. Se a geração falhar, `refund_generation` devolve os créditos. As ferramentas das próximas fases chamam essas funções a partir das Edge Functions.
- As chaves de API ficam cifradas no servidor. O navegador só vê os 4 últimos caracteres.

## Estrutura

```
src/
  lib/backend/   acesso a dados: supabase.ts (real) e local.ts (demonstração)
  lib/catalog.ts ferramentas (ícone, rota, fase) e modelos de IA
  state/         estado global (sessão, marca, planos, acesso) e modelo escolhido
  components/    layout (menu, barra superior) e componentes visuais
  pages/         telas; pages/admin = painel administrativo
supabase/
  migrations/    banco de dados
  functions/     api-keys (BYOK), payment-webhook (Hotmart/Kiwify/Ticto/outros) e as funções de cada ferramenta
```

## Thumbnails e Fotos Pro (Fase 3)

**Thumbnails**
- **Clonar capa:** cole o link do vídeo (a capa é puxada do YouTube) ou envie a imagem. A IA extrai o "DNA visual" (ideia, layout, cores, tipografia, emoção, elementos) e recria a capa do zero com o seu texto e o seu rosto.
- **Buscar YouTube:** procura vídeos e usa a capa escolhida como referência (precisa de `YOUTUBE_API_KEY`).
- **Criar do zero:** sem referência, a partir do tema do vídeo.
- **Configuração:** título principal, subtítulo, texto de destaque, prompt de ajustes, foto da pessoa e quantidade (1, 2 ou 4). Formato 16:9 fixo.
- **Resultados:** Baixar, Salvar, Prompt (copia o prompt usado) e Excluir. Abaixo aparece "Suas thumbnails" com as últimas geradas.

**Fotos Pro**
- **Modelos:** estilos de ensaio por categoria (Profissional, Lifestyle, Moda, Criativo, Fitness, Evento), busca, ordenação (Recentes, Mais usados, Favoritos), curtidas e usos. "Remixar este modelo" leva para o estúdio com o estilo aplicado.
- **Estúdio:** envie de 1 a 4 fotos. O painel "Refinar estúdio" tem quantidade (1 a 10), prompt livre, formato e as opções de Expressão, Ângulo, Lente/Foco, Iluminação e Cenário.
- **Resultados:** "Suas fotos estão prontas", com Gerar mais variações, Nova sessão e Baixar todas.
- Os estilos são cadastrados em **Administração > Modelos** (escolha a ferramenta Fotos Pro), com imagem, categoria, descrição e orientação para a IA.

**Servidor:** `generate-image` gera as duas ferramentas (mesmo fluxo de créditos dos Criativos, em `_shared/runner.ts`), `analyze-thumbnail` extrai o DNA da capa sem gastar créditos e `youtube-search` faz a busca.

## Robô de Copy e Assistente (Fase 4)

- **6 passos:** (1) tipo de peça — anúncio, página de vendas, VSL, captura, e-mail, WhatsApp, post, institucional, webinário; (2) tom, tamanho, mídia e abordagem (Diagnóstica/Persuasiva); (3) briefing (produto, avatar, dor, resultado, big idea, red line, contexto); (4) copywriter (Hormozi, Halbert, Ogilvy, Brunson, Kennedy, Schwartz, Sugarman, Escola brasileira); (5) "A Matriz" traça 4 ângulos com tensão, promessa e o que evitar ("Gerar outros ângulos"); (6) resultado.
- **Resultado:** versão principal, variações A/B (5 em anúncios), checklist de qualidade, "O que você quer melhorar?" (gera nova versão), Mudar ângulo, Copiar, Salvar e "Criar criativos com estes títulos" (abre os Criativos com 3 títulos prontos).
- **Histórico:** aba com todas as copies geradas; abrir, copiar, salvar na Biblioteca ou excluir.
- **Custo:** os ângulos não gastam créditos; cada copy (inclusive cada refinamento) é uma geração de Copies (1 crédito por padrão, ou grátis/BYOK conforme o plano).
- **Assistente do Dashboard:** chat com IA (não gasta créditos), liberado para quem tem o Robô de Copy completo (plano, compra avulsa ou admin). A conversa não fica salva.
- **Servidor:** `generate-copy` (ações `angles` e `write`, prompts e base de conhecimento em `_shared/copies.ts`, cobrança em `runTextGeneration` de `_shared/runner.ts`) e `assistant-chat`.

## Páginas (Fase 5)

- **Minhas páginas:** cards com prévia, "editada há N", selo "No ar" e menu (Editar, Duplicar, Baixar HTML, Excluir). Botões **Criar com IA** e **Importar HTML** (arquivo ou colar código).
- **Criar com IA:** Usar template (aba Templates), **Clonar** (print da página ou link https — a IA lê o design e escreve com a sua copy) ou **Do zero** (prompt aberto). Campos: nome, sobre o produto, copy pronta (dá para puxar do Robô de Copy), link de checkout, estilo, cor e até 4 imagens. Leva ~40–90 s.
- **Templates:** 6 prontos que vêm com o app (`public/page-templates`: Jardinagem, Curso de Violão, Finanças da Família, Máquina de Vendas Instagram, Criativos ilimitados, Estilo streaming) + os cadastrados em **Administração > Modelos > Páginas** (HTML). Prévia em tela cheia (computador/tablet/celular), **Usar este** (cópia sem custo) e **Remixar** (IA reescreve para o seu produto).
- **Editor:** seções (selecionar, reordenar, duplicar, remover, **adicionar com IA**), dois cliques num texto para editar à mão, **chat de edição com IA** (página inteira ou só a seção selecionada) com ações rápidas (Mudar cores, Melhorar copy, Espaçamento, Reestilizar hero, Dark mode, Light mode, Mobile first), desfazer/refazer, prévia computador/tablet/celular com zoom, Código, salvamento automático, Preview, Baixar e **Publicar** (`/p/<endereço>`).
- **Custo:** criar com IA = 1 geração de Páginas (5 créditos por padrão); cada edição/nova seção com IA = 1 crédito (`charge_tool_credits`); importar, usar template, editar à mão e publicar não custam. Quem só tem a geração grátis não edita com IA.
- **Segurança:** o HTML das páginas sempre roda em iframe com `sandbox` sem `allow-same-origin` (editor, prévias e página pública), então scripts da página não acessam a sessão do app.
- **Servidor:** `generate-page` (ações `create`, `edit`, `section`; prompts em `_shared/paginas.ts`; a IA devolve HTML puro). Banco em `0004_paginas.sql` (tabela `pages`, `published_page` para o link público).

## Carrosséis (Fase 6)

- **Novo carrossel:** escolha o template (Storytelling cinematográfico, Twitter/X, Meme, Metadinha, Esse constrói / esse destrói), o tema (ou uma copy — dá para puxar do Robô de Copy, ou vir direto pelo botão "Criar carrossel com esta copy"), quantidade de slides (3–12), tom, CTA e o selo do autor (foto, nome, @). **Criar com IA** escreve slide a slide + legenda (~15 s); **Começar em branco** abre o template com textos de exemplo.
- **Editor:** "Slide N de M", 5 formatos (1:1, 4:5, 3:4, 9:16, 16:9), lista de slides (+ Novo slide, duplicar, mover, excluir), arrastar elementos, canto roxo redimensiona, dois cliques editam o texto, **o texto diminui sozinho para caber na caixa**. Painel: Adicionar (Texto, Imagem, Forma, Autor), elemento selecionado (fonte, tamanho, peso, cor, alinhamento, sombra, maiúsculas, fundo; imagem: substituir, ajuste, zoom, cantos; largura/altura/posição/rotação/opacidade), Fundo do slide (cor, imagem do computador / gerada com IA / da biblioteca, posição X/Y, zoom, escurecer, "usar em todos", sombra para destaque do título), Layout do slide (capa/conteúdo/CTA), Camadas e Selo de autor (todos os slides). Desfazer/refazer (Ctrl+Z / Ctrl+Y), Delete remove, salvamento automático.
- **Legenda IA** (modal com a legenda do roteiro, editável; "Gerar com IA" = 1 crédito) e **Exportar** (este slide em PNG ou todos em ZIP com `legenda.txt`; PNG em 1080 px de largura, gerado no navegador com `html-to-image`).
- **Custo:** roteiro = 1 geração de Carrosséis (3 créditos por padrão); cada imagem com IA = 1 geração; Legenda IA avulsa = 1 crédito (`charge_tool_credits`). Editar e exportar não custam.
- **Servidor:** `generate-carousel` (ações `script`, `caption`, `image`; prompts por template em `_shared/carrosseis.ts`). Banco em `0005_carrosseis.sql` (tabela `carousels` com os slides em JSON). Templates em `src/tools/carrosseis/templates.ts`.

## Influencer IA e Vídeos (Fase 7)

**Influencer IA**
- Início com Criar do zero, Meus influencers, **Usar pronto** (influencers que o admin publica no perfil deles) e Gerar vídeo.
- Assistente em 4 passos: Como criar? (upload de referência, descrever em texto, combinar referências) → Identidade (nome, nicho, bio, idade 18+, gênero) → Aparência → Revisão (estilo da sessão, 2/4/6/10 fotos iniciais, produto opcional).
- A IA monta o **DNA do Avatar** (JSON com rosto, olhos, cabelo, corpo, traços e uma descrição visual) e gera as fotos uma a uma; a primeira foto de rosto vira referência das próximas para manter a mesma pessoa.
- Perfil: Gerar mais (tipo Rosto/Corpo inteiro/Cenário/Com produto/Lifestyle, estilo, roupa/cenário), filtros, galeria numerada (capa, baixar, remover), DNA com "Copiar JSON", **Baixar tudo** (ZIP) e "Usar este influencer em" Criativo (fotos vão como "foto da pessoa"), Carrossel (nome + foto no selo) e Vídeo UGC.
- Custo: cada foto = 1 geração de Influencer IA; criar o DNA não custa.

**Vídeos** (Gemini Omni Flash — o Veo 3.1 Preview foi desligado na API do Gemini em 22/10/2026)
- Assistente: Modo (Texto → Vídeo, Influencer IA, Imagem → Vídeo, UGC, Storyboard) → Conteúdo → Estilo (7) → Formato (9:16/16:9, 720p/1080p) → Voz & Som (roteiro com "Gerar com IA", idioma, emoção, 8 vozes descritas, som ambiente) → Revisar.
- O vídeo (~8 s, com áudio nativo: fala com sincronia labial, sons e música) é gerado **em segundo plano** no Google; o app consulta a cada 5 s. Dá para sair da tela: o vídeo termina e aparece em "Seus vídeos".
- Resultado: player, Baixar e abas **Info / Refinar / Estender / Variar**. Storyboard = várias cenas encadeadas (cada cena estende a anterior).
- Custo: cada clipe (inclusive refinar/estender/variar e cada cena do storyboard) = 1 geração de Vídeos. Se o Google recusar, os créditos voltam.
- A voz é descrita no pedido (o modelo não aceita voz pronta nem clonagem); não há ElevenLabs.

**Servidor:** `generate-influencer` (`create`, `photo`, `clone`; prompts em `_shared/influencer.ts`) e `generate-video` (`script`, `start`, `status`; Interactions API com `background: true` em `_shared/videos.ts`). Banco em `0006_influencer_videos.sql`. ID do modelo de vídeo trocável pelo secret `MODEL_VIDEO`.

## Slides (Fase 8)

- **"Slides Dopaminérgicos":** transforma conteúdos, aulas, webinars e apresentações em telas que prendem a atenção. Usa o mesmo motor (tabela, editor e renderizador) dos Carrosséis, em **16:9**.
- **Nova apresentação:** 5 templates (Dopaminérgico, Impacto, Aula/Webinar, Minimalista claro, VSL com legenda gigante), tema, **material base** (roteiro, transcrição, copy ou tópicos — dá para puxar do Robô de Copy), objetivo (aula, webinar, VSL, vendas, palestra, conteúdo), 6 a 30 slides, tom e chamada final. A IA escreve os slides e as **notas do apresentador** de cada um (~20 s).
- **Editor:** o mesmo dos carrosséis + painel **Notas do apresentador**. **Apresentar** abre em tela cheia (setas/espaço/clique avançam, N mostra as notas, Esc sai). **Exportar:** PDF de todos os slides (JPEG em 2160 × 1216; ~1 MB para 10 slides), PNG de um slide ou ZIP com todos + `notas-do-apresentador.txt`.
- **Custo:** roteiro = 1 geração de Slides (3 créditos por padrão); imagem com IA = 1 geração. Editar, apresentar e exportar não custam.
- **Servidor:** `generate-carousel` com `kind: "slides"` (prompt `slidesPrompt` em `_shared/carrosseis.ts`). Banco em `0007_slides.sql` (coluna `kind` em `carousels` e Slides deixa de ser "Em breve").

## Publicar na Vercel

1. Em https://vercel.com/new, importe o repositório do GitHub. A Vercel reconhece o Vite sozinha (as configurações estão em `vercel.json`, que também faz as rotas como `/criativos` funcionarem ao recarregar a página).
2. Em **Settings > Environment Variables**, cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e faça um novo deploy. Sem elas o site sobe em modo demonstração.
3. No Supabase, em **Authentication > URL Configuration**, coloque o endereço da Vercel em **Site URL** e adicione `http://localhost:5173/**` em **Redirect URLs** para continuar testando no computador.
