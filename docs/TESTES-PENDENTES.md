# Testes pendentes (rodar no fim, no site real)

> Combinado em 22/10/2026: terminar a construção de tudo e rodar os testes no final.
> Cada fase nova acrescenta seus testes aqui. Marque `[x]` ao passar. Erros: copie a mensagem da tela ou o log em
> Supabase > Edge Functions > (função) > Logs. O Claude confere o banco depois de cada bloco
> (`npx.cmd supabase@2.121.0 db query --linked --project-ref sqvomkvubducwswmimqz`).

## Já testado
- [x] Conta admin criada (primeira conta = admin) — conferido no banco.
- [x] Criativos: geração real com Nano Banana 2 (modo admin, 0 créditos, arquivo no Storage) — 22/10.
- [x] Chave Google com faturamento: Gemini 3.8 Flash, 3.1 Pro, Nano Banana 2 e Pro respondem (teste direto na API).
- [x] As 7 funções no ar (401 sem login; webhook com token errado → 401).

## Bloco A — como admin (Fases 2 e 3)
- [ ] **5 Mestres da Copy**: Criativos → Criar do zero → Escrever com os 5 Mestres → público com 10+ caracteres
      → 3 opções → usar uma.
- [ ] **Clonar**: Criativos → Clonar → enviar imagem de anúncio → gerar 1.
- [ ] **Editar**: num resultado, Editar → "deixe o fundo vermelho" → sai nova versão.
- [ ] **Thumbnails**: Clonar capa → link do YouTube → aparece o DNA → título → gerar 2.
- [ ] **Fotos Pro**: antes cadastrar um estilo (Administração → Modelos → Fotos Pro: foto, "Retrato
      corporativo", categoria Profissional, orientação "retrato corporativo, terno, fundo de escritório
      desfocado, luz suave") → Fotos Pro → estilo → 1–4 fotos → gerar 2.
- [ ] (Opcional) Buscar YouTube — só com `YOUTUBE_API_KEY` cadastrada.

## Bloco B — conta de cliente
- [ ] **Grátis**: janela anônima → criar conta com outro e-mail (ex.: `seuemail+cliente@gmail.com`) → gerar 3
      criativos → 2 saem, o 3º pausa com aviso de liberação.
- [ ] **Premium**: admin → Clientes → cliente para Premium (1.000 créditos) → gerar 1 criativo → 998.
- [ ] **Básico (BYOK)**: cliente para Básico → gerar → "Cadastre sua chave" → Configurações → Chaves de API →
      chave Google → gerar de novo.
- [ ] **Estorno**: cliente de volta a Premium → seletor GPT Image 2 (sem `OPENAI_API_KEY`) → falha → créditos
      voltam no extrato.
- [ ] **Webhook**: Administração → Pagamentos → produto provedor "Outro", ID `teste-premium`, libera Premium →
      o Claude dispara a chamada com o `WEBHOOK_TOKEN` (e-mail ex.: `seuemail+webhook@gmail.com`) → conta criada,
      convite recebido, evento em "Últimas notificações recebidas".

## Fase 4 — Robô de Copy e Assistente
Já conferido por mim: fluxo completo em demo (6 passos, ângulos, resultado, refinar, salvar, histórico, levar
para Criativos, chat) e prompts reais com o Gemini 3.8 Flash (ângulos, copy de anúncio, assistente).
- [ ] **Copy real (admin)**: Copies → Anúncio pago → Meta Ads → briefing → Dan Kennedy → aparecem 4 ângulos
      (~15 s) → Gerar → versão principal + 5 variações + checklist (~30 s).
- [ ] **Página de vendas Longa** (a mais pesada): confirmar que termina em menos de ~2 min, sem erro de tempo.
- [ ] **Gerar outros ângulos**: os novos não repetem os anteriores.
- [ ] **Refinar** com "Mais agressivo" → "Versão 2 de 2".
- [ ] **Mudar ângulo** (modal) → gera nova versão com outro ângulo.
- [ ] **Criar criativos com estes títulos** → Criativos abre com os 3 títulos preenchidos → gerar 1.
- [ ] **Histórico**: copies aparecem; abrir, copiar, salvar (aparece na Biblioteca com o texto), excluir.
- [ ] **Assistente do Dashboard** (admin): "Gerar 5 ideias de headlines" responde em português, sem `*` soltos.
- [ ] **Cliente Free**: Copies tem 2 gerações grátis (ângulos não contam); a 3ª copy pede liberação; o chat do
      Dashboard mostra "O chat com IA vem com o Robô de Copy".
- [ ] **Cliente Premium**: cada copy desconta 1 crédito (refinar também); chat liberado.
- [ ] **Cliente Básico (BYOK)**: sem chave → aviso com botão "Cadastrar chave"; com chave → gera sem gastar créditos.

## Fase 5 — Páginas
Já conferido por mim: fluxo em demo (templates com prévia, Usar este → editor, chat de edição, seções
mover/adicionar, desfazer/refazer, publicar e abrir `/p/...`, Criar do zero → editor) e prompts reais com o
Gemini (6 páginas criadas, editar seção, dark mode na página inteira, nova seção). A seleção de seção por
clique na prévia e a edição de texto com duplo clique foram testadas carregando o script direto (o navegador
de teste não clica dentro de iframes) — **conferir com o mouse de verdade**.
- [ ] **Criar do zero (admin)**: nome + sobre → "Arquitetando sua página..." → abre no editor em ~1 min.
- [ ] **Clonar por print** e **clonar por link** (ex.: uma landing pública https) → design parecido, texto seu.
- [ ] **Remixar um template** com o seu produto; **Usar este** sem custo.
- [ ] **Puxar copy do Robô de Copy** no formulário e conferir que a página usa essa copy.
- [ ] **Imagens**: enviar logo/foto no formulário → aparecem na página.
- [ ] **Editor com o mouse**: clicar numa seção (contorno roxo e "Seção: X" no chat), dois cliques num título,
      mudar o texto, Enter → salva ("Salvo agora").
- [ ] **Chat**: "Mudar cores" (página inteira) e um pedido só na seção selecionada; Desfazer volta.
- [ ] **Adicionar seção** com IA (entra depois da selecionada ou antes do rodapé).
- [ ] **Código**: editar e Aplicar. **Preview** em tablet/celular.
- [ ] **Publicar** com um endereço → abrir o link numa janela anônima (sem login) → página aparece. Despublicar
      → link mostra "Página não encontrada".
- [ ] **Importar HTML** (arquivo e colar) → seções aparecem no painel.
- [ ] **Admin > Modelos > Páginas**: cadastrar um template com HTML → aparece na aba Templates.
- [ ] **Cliente Free**: 1 página grátis com IA; a edição com IA mostra o aviso de acesso completo, mas a edição
      manual e publicar funcionam; a 2ª criação pede liberação.
- [ ] **Cliente Premium**: criar = 5 créditos; cada edição/nova seção com IA = 1 crédito; falha devolve.
- [ ] **Cliente Básico (BYOK)**: cria e edita sem gastar créditos (com a chave dele).

## Fase 6 — Carrosséis
Já conferido por mim: em demo, os 5 templates na aba Templates, "Usar este" → formulário → Criar com IA →
editor com 7 slides, arrastar um título, texto que encolhe para caber, Legenda IA, imagem de fundo gerada,
exportar 1 slide (PNG 1080×1350 com a fonte certa) e todos (ZIP). Roteiro e legenda testados com o Gemini real.
- [ ] **Roteiro real (admin)**: Storytelling com um tema → ~15 s → slides com história + legenda pronta.
- [ ] Os outros 4 templates com IA (Twitter, Meme, Metadinha, Constrói/Destrói) — textos no lugar certo.
- [ ] **Robô de Copy → "Criar carrossel com esta copy"** → formulário já preenchido.
- [ ] **Imagem com IA** no fundo (Nano Banana) e numa camada de imagem (template Meme).
- [ ] **Foto do autor** enviada no formulário aparece no selo de todos os slides.
- [ ] **Editor com o mouse**: arrastar, redimensionar pelo canto roxo, dois cliques num texto, Delete, Ctrl+Z.
- [ ] **Formatos**: trocar para 9:16 e 1:1 — os elementos se reposicionam sem quebrar.
- [ ] **Exportar** todos em ZIP com a imagem de fundo do Storage (confere se a imagem aparece no PNG).
- [ ] **Cliente Free**: 1 roteiro grátis; a Legenda IA avulsa pede acesso completo; editar/exportar funcionam.
- [ ] **Cliente Premium**: roteiro = 3 créditos, imagem com IA = 3 créditos, Legenda IA = 1 crédito.

## Fase 7 — Influencer IA e Vídeos
Já conferido por mim: Omni Flash de verdade pela API (vídeo de 8 s com áudio, pronto em 20 s a 360p); DNA do
avatar + 2 fotos com o mesmo rosto (Nano Banana 2); em demo: assistente do influencer → perfil com fotos →
"Vídeo UGC" → assistente de vídeo com roteiro por IA → resultado.
- [x] Custo de Vídeos ajustado (60 créditos, sem grátis) na migração 0008.
- [ ] **Influencer por descrição** (admin, 4 fotos) → DNA aparece, fotos chegam uma a uma, mesmo rosto.
- [ ] **Influencer por upload** de uma foto sua → as fotos geradas parecem você.
- [ ] **Combinar referências** (2–3 fotos) → um rosto único.
- [ ] **Gerar mais** "Com produto" enviando a foto de um produto.
- [ ] **Baixar tudo** (ZIP com fotos + dna-do-avatar.json).
- [ ] **Usar em Criativo** (fotos entram como "foto da pessoa") e **em Carrossel** (nome + foto no selo).
- [ ] **Admin: publicar um influencer** ("Usar pronto") → com uma conta de cliente, "Usar este" copia para ela.
- [ ] **Vídeo Texto → Vídeo** 9:16 com fala → ~1 min → toca com áudio e fala em português.
- [ ] **Vídeo Influencer/UGC** com a Maya → o rosto bate com as fotos.
- [ ] **Imagem → Vídeo** com uma foto sua.
- [ ] **Refinar**, **Estender** e **Variar** um vídeo pronto.
- [ ] **Storyboard** com 2 cenas → segundo clipe continua o primeiro.
- [ ] **Sair da tela** durante a geração → voltar → o vídeo aparece pronto em "Seus vídeos".
- [ ] **Cliente Free**: 1 vídeo grátis e 1 foto grátis de influencer; depois pede liberação.
- [ ] **Cliente Premium**: cada clipe desconta o custo de Vídeos; se o Google falhar, os créditos voltam.

## Fase 8 — Slides
Já conferido por mim: em demo, Slides liberado, Nova apresentação → 10 slides 16:9 com notas, só formato 16:9,
PDF de 10 páginas (921 KB), modo Apresentar (setas, N para notas, Esc volta ao slide certo). Roteiro real com o
Gemini (8 slides + notas em 20 s).
- [ ] **Dashboard**: o card Slides não mostra mais "Em breve".
- [ ] **Apresentação com IA** a partir de um material longo (ex.: transcrição de uma aula) → slides + notas.
- [ ] Os 5 templates (Dopaminérgico, Impacto, Aula, Minimalista, VSL) — textos cabem nas caixas.
- [ ] **Notas**: editar as notas de um slide → aparecem no Apresentar (tecla N) e no ZIP.
- [ ] **Apresentar** em tela cheia num monitor/projetor: setas, clique, Esc.
- [ ] **PDF**: abrir no leitor de PDF — nítido, fontes certas, 1 slide por página.
- [ ] **Imagem de fundo com IA** em formato 16:9.
- [ ] **Cliente Free**: 1 apresentação grátis com IA; **Premium**: roteiro desconta o custo de Slides.

## Preços e créditos (migração 0008)
Já conferido por mim: valores aplicados no banco real (planos, custos, grátis, funções) e 8 testes SQL novos.
- [ ] **Configurações > Plano e créditos**: Básico R$ 37 (150 créditos) e Premium R$ 119 (500 créditos).
- [ ] **Administração > Ferramentas**: custos 5/2/8/2/3/60 e 1 grátis (Vídeos 0) — dá para ajustar ali.
- [ ] **Cliente Premium**: criativo desconta 5; imagem dentro de carrossel desconta 5; edição de página com IA
      desconta 3; vídeo desconta 60.
- [ ] **Renovação pelo webhook** (provedor "Outro", `event: "renewed"`): saldo baixo volta a 500; saldo acima
      de 500 não muda.
- [ ] **Cadastrar os links de checkout** dos novos preços na Hotmart/Kiwify e nos planos (Administração > Planos).
- [ ] (Opcional) Pacotes avulsos de créditos em Administração > Pagamentos.

## Funil por ferramenta (migração 0009)
Já conferido por mim: migração aplicada no banco real, 13 testes SQL novos, telas testadas em demo (cadeado,
selo de teste, loja, card do início, admin) e o webhook real com um produto de teste (venda +100 créditos,
venda repetida barrada, estorno retira a ferramenta; dados apagados depois).
- [ ] **Administração > Ferramentas**: editar uma ferramenta, colar o link de checkout, mudar créditos inclusos
      e texto de venda; a tabela mostra "R$ 27,00/mês · 100 créditos inclusos".
- [ ] **Administração > Planos > Pacotes de créditos**: criar, editar e excluir uma recarga.
- [ ] **Administração > Pagamentos**: o card "Pendências do funil" lista o que falta e fica verde quando tudo
      tem link e produto.
- [ ] **Cliente Free** numa ferramenta com link: selo "1 geração grátis" + botão "Liberar por R$ 27,00/mês";
      depois do teste, o cadeado mostra preço, créditos inclusos e "Ou leve todas as 9 ferramentas no Básico".
- [ ] Clicar em "Liberar agora": o checkout abre com o e-mail e o nome do cliente preenchidos.
- [ ] **Compra real de teste** (cupom 100% na Hotmart/Kiwify) de uma ferramenta: a conta recebe a ferramenta e
      100 créditos; em Pagamentos a notificação fica `processed` com "+100 créditos".
- [ ] **Configurações > Plano e créditos** do cliente que comprou uma ferramenta: aparece em "Ferramentas
      avulsas", as recargas e "Libere mais ferramentas" com as outras.
- [ ] **Início** do mesmo cliente: card "Você tem 1 de 9 ferramentas... só R$ 10,00 a mais do que você já paga".

## Landing page e seletor de modelo (migração 0010)
Já conferido por mim: tabela criada no banco real (leitura pública, só o admin edita; 3 testes SQL), página e
admin testados em demo (VSL do YouTube, botão depois de 5 s, utm repassado ao checkout).
- [ ] **Administração > Landing page**: colar a VSL real (YouTube/Vimeo/Panda ou VTurb), o link do checkout e salvar.
- [ ] Abrir `/oferta` numa aba anônima (sem login), no celular e no computador: vídeo toca, botão leva ao checkout.
- [ ] Com a VTurb por código: conferir se o player carrega (se não, usar a opção de iframe da VTurb).
- [ ] Abrir `/oferta?utm_source=teste` e conferir que o checkout abre com `utm_source=teste`.
- [ ] **Seletor de modelo** (logado, numa ferramenta de texto ou imagem): sem chave da OpenAI, não aparecem GPT-5
      nem GPT Image.

## 1 crédito por uso e plano Teste (migração 0011)
Já conferido por mim: valores aplicados no banco real (1 crédito por uso e por ação extra, R$ 29, 20 créditos
inclusos, plano Teste, Básico 30, Premium 100, recargas 20/60/200), testes SQL atualizados, `generate-page` e
`generate-carousel` republicadas lendo o custo extra do banco, telas testadas em demo.
- [ ] **Administração > Ferramentas**: mudar "Créditos por uso de IA" e "ação extra" de uma ferramenta; a tela da
      ferramenta passa a mostrar o novo custo ("Custo do roteiro: 1 crédito").
- [ ] Conferir o alerta **"Prejuízo provável"** em Vídeos e decidir o custo (o admin sugere 4 créditos).
- [ ] **Cliente que comprou só Carrosséis** (compra de teste): recebe 20 créditos; roteiro, imagem no slide e
      Legenda IA descontam 1 cada; as outras ferramentas mostram o teste grátis e depois o cadeado com R$ 29.
- [ ] Configurações > Plano e créditos mostra o plano **"Teste"**.

## Custo de API e margem no admin
Já conferido por mim em demo: tabela de custos em Ferramentas, margens nos cards e nos formulários de plano,
recarga e ferramenta.
- [ ] Mudar o dólar ou a taxa em Ferramentas e ver as margens mudarem em Planos.
- [ ] Mudar os créditos por uso de Vídeos e ver a margem sair do vermelho.
- [ ] Conferir os custos com a fatura real do Google depois das primeiras vendas e ajustar `API_COST_USD` se precisar.

## Antes dos testes do site
- [ ] Subir o código novo para o GitHub (esta pasta veio de zip, sem Git) para a Vercel publicar o front-end
      atualizado. Sem isso o site não mostra as telas novas.
