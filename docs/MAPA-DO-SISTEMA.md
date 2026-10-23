# Mapa do sistema (base: vídeos da "Alta Forja" / plataforma FlowSell)

Levantado a partir dos 4 vídeos desta pasta (telas + parte do áudio).
O nome "FlowSell" e a marca serão trocados pelos seus.

---

## 1. O que é o produto

Um **hub SaaS de geração de conteúdo com IA** para quem vende no digital.
Há 9 ferramentas em um painel só, e o dono da plataforma vende assinaturas.

**Modelo de negócio mostrado no vídeo:**
| Plano | Preço | Como funciona |
|---|---|---|
| Básico | R$ 47/mês | Uso ilimitado, o cliente conecta a **própria chave de API** (BYOK: OpenAI / Google) |
| Premium | R$ 97–147/mês | Sem precisar de API, vem com **créditos** (ex.: 1.000 créditos iniciais). Você paga a API e revende créditos |
| Upsells | R$ 97 cada | Cada ferramenta pode ser vendida separada (ex.: "Thumbs Virais", "Criativos Infinitos") |

O código original foi feito em **React** e é editado no **Lovable**.

---

## 2. Estrutura geral (layout)

**Barra superior:** busca ("Buscar modelos, projetos, templates…"), **seletor de modelo de IA**
(Nano Banana 2 Flash / Nano Banana Pro / Nano Banana 1, GPT Image 2 / GPT Image 1, Gemini 2.5 Pro/Flash, GPT‑5),
modo claro/escuro, notificações, botão **"+ Novo projeto"** e avatar.

**Menu lateral:**
- Dashboard
- Biblioteca (tudo o que foi salvo)
- **Estúdio IA:** Criativos · Carrosséis · Vídeos · Thumbnails · Páginas · Copies · Influencer IA · Fotos Pro · Slides
- **Conta:** Projetos *(em breve)* · Treinamentos · Marca *(em breve)* · Configurações
- Rodapé: usuário logado + sair

**Padrão de cada ferramenta:** abas **Criar · Modelos · Biblioteca**. O resultado aparece como
"Ativos de Performance" com botões Baixar / Salvar / Editar / Excluir.

---

## 3. Dashboard
- "Bem-vindo de volta, {usuário}!"
- 4 cards: criativos gerados · vídeos renderizados · % produtividade · plano atual (Free/Pro)
- "O que você quer criar hoje?": grade com as 9 ferramentas (selo "MAIS USADO" em Criativos)
- Coluna direita: "Seu desempenho (30 dias)", card **FlowSell Pro → Upgrade agora** e
  **Flow AI Assistant** (chat com atalhos: "Criar um criativo para tráfego", "Gerar 5 ideias de headlines", "Transformar texto em carrossel")
- "Projetos recentes" com miniaturas e etiqueta do tipo (PNG, TXT, MP4…)

---

## 4. Ferramentas

### 4.1 Criativos (anúncios em imagem)
- Início: **Selecionar modelo** (biblioteca curada) ou **Clonar** (envia uma referência e a IA copia layout, cores, tipografia e estilo)
- Formulário:
  1. **Copies:** Headline + Sub-headline, com "+ Adicionar copy" e botão **"Escrever com os 5 Mestres da Copy"**
     (modal: público-alvo, quantidade de opções 1–N; a IA roda "Avatar Research" no estilo Kennedy/Schwartz e revisa com o "Comitê dos 5 Mestres", seguindo as políticas do Meta Ads)
  2. **Foto(s) da pessoa:** a IA usa o rosto fiel em todos os layouts; sem foto, cria um personagem fictício
  3. **Produto / Asset & Logo** (opcional)
  4. Elementos opcionais e quantidade a gerar
- Geração em **lote** com fila ("Gerando seus criativos 3 de 4", pausar/parar e retomar lote interrompido)
- Aba **Modelos:** galeria de templates com busca e filtros (ex.: Cartas, Roubo ao Cofre, Foi Pego, Grafit Neon, Prisão, Cinema, Ataque do Gato). Cada um tem **"Remixar com IA"**, **"Usar como base"** e favoritar

### 4.2 Carrosséis ("Fábrica de Carrosséis")
- Editor de slides (ex.: "Storytelling Cinematográfico", 10 slides) com formatos 1:1, 4:5, 9:16 etc.
- Painel lateral: adicionar imagem (upload/biblioteca/IA), imagem de fundo da capa, posição X/Y, zoom,
  sombra para destaque do título, tamanho, opacidade, cor, camadas (textos/imagens), layout do slide e ajustes avançados
- Selo de autor (foto + @), "Legenda IA" e **Exportar**
- Slide final pronto com CTA para comentar e receber algo
- Templates de carrossel (o dono pode adicionar mais): Storytelling cinematográfico, "metadinha", meme, formato Twitter

### 4.3 Páginas (landing pages)
- "Páginas que conquistam e convertem": **Criar com IA** ou **Importar HTML**
- Pontos de partida: **Usar template** · **Clonar** (imagem ou link de referência) · **Do zero** (prompt)
- **Editor visual:** árvore de seções (Hero, Section‑1…7, Footer), "+ Adicionar seção", desfazer/refazer,
  pré-visualização desktop/tablet/mobile, zoom, ver **código**, preview, salvar e **Publicar**
- **Chat de edição com IA** e ações rápidas: Mudar cores, Melhorar copy, Espaçamento, Reestilizar hero, Dark mode, Light mode, Mobile first
- "Minhas páginas" e uma galeria de **templates prontos** (ex.: Jardinagem, Curso de Violão, Finanças da Família, Máquina de Vendas Instagram, Sedução)

### 4.4 Thumbnails (YouTube)
- Abas: **Clonar capa** · **Buscar YouTube** · **Criar do zero**
- Clonar: cola a URL do vídeo **ou** envia a thumbnail, e a IA "extrai o DNA visual da capa"
- Configurar geração: título principal, subtítulo, texto de destaque, **prompt de ajustes**, foto da pessoa (PNG recomendado)
- Gera 2 variações em 16:9 com o Nano Banana 2
- Galeria "Suas thumbnails"

### 4.5 Fotos Pro (estúdio de fotos)
- Aba **Modelos** com categorias (Profissional, Lifestyle, Moda, Criativo, Fitness, Evento) e ordenação (Recentes, Mais usados, Favoritos).
  Exemplos: Retrato corporativo, Empresário Brilhante, Corporativo Espontâneo, Retrato Editorial Intimista
- Envia uma foto e gera fotos profissionais mantendo a identidade
- Painel **"Refinar estúdio"**: referência ativa, quantidade (1–N), prompt livre, **Expressão** (Natural, Sorriso leve, Sério, Confiante, Pensativo, Olhar lateral), **Ângulo**, **Lente/Foco**, **Iluminação**, **Cenário**
- "Gerar mais variações", "Nova sessão", "Baixar todas"

### 4.6 Influencer IA
- "Crie seu Influencer IA: gere 20+ fotos realistas de um avatar consistente"
- Opções: **Criar do zero** · **Meus influencers** · **Usar pronto** (biblioteca) · **Gerar vídeo** (UGC com IA)
- Assistente em 4 passos:
  1. **Como criar?** Upload de referência · Descrever em texto · Combinar referências
  2. **Identidade:** nome, nicho (lifestyle, fitness, moda, tech, beauty, gaming, food, viagem), bio curta, idade, gênero
  3. e 4. aparência e revisão
- Geração inicial de ~10 imagens com escolha de estilo (ex.: natural, casual); em "Meus influencers" dá para reaproveitar o mesmo avatar e trocar roupa ou cenário
- Perfil do influencer: galeria com ~10 fotos e filtros (Rosto, Corpo inteiro, Cenário, Com produto, Lifestyle),
  "**DNA do Avatar**" (JSON copiável) e atalhos para usar em Criativo, Carrossel e Vídeo UGC

### 4.7 Vídeos (gerador de vídeos)
- "Gerar vídeo com IA", powered by **Google Veo 3 + ElevenLabs**
- Assistente: Modo → Conteúdo → Estilo → Formato → Voz & Som → Revisar
  - Modo: Texto→Vídeo · Influencer IA · Imagem→Vídeo · UGC · Storyboard
  - Estilo: Cinematográfico, Hiper-realista, UGC/Vlog, Comercial, Cyberpunk, Sonhador, Documentário
- Tela de resultado: player 9:16; abas Info / Refinar / Estender / Variar; **roteiro** com "Gerar com IA",
  idioma, **emoção** (Neutro, Animado, Sério, Sussurro, Dramático, Alegre, Triste), **voz** (Sarah, Laura, Alice, Lily, Matilda, Jessica, George, Charlie…), Baixar

### 4.8 Copies (Robô de Copy)
- Abas **Criar Copy** · **Histórico**, assistente de 6 passos
  1. **O que você quer criar?** Anúncio pago · Página de vendas · VSL · Página de captura · E-mail/sequência · WhatsApp/comunidade · Post para redes · Página institucional · Webinário/evento
  2. **Como você quer essa copy?** Tom (Persuasivo, Direto e agressivo, Educativo, Storytelling, Provocador, Empático) · Tamanho (Curta/Média/Longa) · Mídia (Meta, Google, YouTube, TikTok, LinkedIn Ads) · Abordagem (Diagnóstica/Persuasiva)
  3. **Briefing:** produto/serviço, avatar, maior dor/problema, resultado prometido, big idea (opcional), red line (opcional), contexto
  4. **Escolha o copywriter:** Alex Hormozi, Gary Halbert, David Ogilvy, Russell Brunson, Dan Kennedy, Eugene Schwartz e um "BR". Cada card explica o estilo
  5. "A Matriz está trabalhando": encontra **ângulos**. O modal "Mudar ângulo da copy" mostra opções com etiqueta (Recomendado, Diagnóstico, Direto, Pedagógico, Provocativo, Contra-intuitivo), tensão, promessa e o que evitar, além de "Gerar outros ângulos"
  6. **Resultado:** versão principal mais variações A/B (o Meta pede pelo menos 5), checklist de qualidade (gancho com tensão, mensagem clara, sem prova inventada, urgência calibrada), campo "o que você quer melhorar?" (ex.: "mais agressivo") e botão copiar
- A base de conhecimento usa frameworks (PAS, FAB, Brunson etc.) e "swipe files" dos copywriters, para a IA seguir critérios em vez de "delirar"
- A copy gerada pode ser levada para Criativos, Carrosséis e Páginas

### 4.9 Slides
- Aparece no menu e na oferta ("Slides Dopaminérgicos": apresentações, aulas, webinars), mas **não foi demonstrado nos vídeos**

---

## 5. Parte administrativa (citada na oferta, não mostrada em tela)
- **Painel admin:** gerenciar clientes, assinaturas e permissões
- **Planos e créditos**, com consumo por geração
- **BYOK:** o cliente cola a própria chave OpenAI / Google
- **White label:** nome, logo, cores, fonte e identidade configuráveis
- **Liberação por ferramenta (funil dentro da plataforma):** quem compra só uma ferramenta (ex.: Thumbnails a R$ 47) vê as outras **bloqueadas** com cadeado.
  O admin pode liberar **1 ou 2 gerações grátis** de cada ferramenta bloqueada e depois mostrar o **link de compra** dela direto na plataforma
- **Integração de pagamento** por webhook (Hotmart, Kiwify, Ticto etc.): a compra libera plano, ferramenta ou créditos automaticamente
- **Treinamentos:** área com vídeos de "como usar a plataforma" (o menu já tem esse item)

---

## 6. Extras vistos no vídeo 4 (página de vendas da Alta Forja)
Calculadora de ganhos com slider de clientes, "Mecanismo de LTV" (entra por R$ 47, sobe para R$ 97, renova todo mês),
lista de bônus, FAQ e oferta (R$ 497 ou 12x R$ 51,34). Serve de referência se você também quiser a página de vendas.

---

## 7. Proposta técnica

| Camada | Escolha |
|---|---|
| Front-end | React + Vite + TypeScript + Tailwind + shadcn/ui (mesmo estilo do original) |
| Back-end / banco / login / arquivos | **Supabase** (Auth, Postgres, Storage, Edge Functions) |
| Imagem | Google Gemini (Nano Banana 2 / Pro) e OpenAI GPT Image |
| Texto (copy, ângulos, páginas) | Gemini 2.5 Pro/Flash ou GPT‑5 |
| Vídeo / voz | Google Veo 3 + ElevenLabs |
| Pagamentos | Webhook Hotmart / Kiwify / Stripe para liberar plano e créditos |

As chaves de API ficam só no servidor (Edge Functions), nunca no navegador.

### Fases sugeridas
1. **Base:** login, layout, dashboard, biblioteca, planos/créditos, BYOK, admin, white label
2. **Criativos** (é o carro-chefe e a ferramenta "mais usada")
3. Thumbnails + Fotos Pro (mesmo motor de imagem)
4. Copies (texto) + "5 Mestres da Copy" dentro de Criativos
5. Páginas (editor + IA)
6. Carrosséis
7. Influencer IA + Vídeos (os mais caros de API)
8. Slides

---

## 8. Lacunas a confirmar
- Telas de **Slides** e **Configurações**: não aparecem nos vídeos (Treinamentos é só citada)
- **Painel admin:** citado, mas não mostrado
- Custo real por geração de cada API, para definir o preço dos créditos

---

## 9. Complemento (revisão tela a tela, 22/10/2026)

Detalhes que estavam nas 42 capturas dos vídeos (pasta `docs/telas`) e não tinham entrado no mapa.

### Geral
- **Seletor de modelo agrupado por fornecedor e com etiquetas.** Imagem: *Google Gemini*: Nano Banana 2 (Flash) `RECOMENDADO`, Nano Banana Pro `MÁXIMA QUALIDADE`, Nano Banana 1 `LEGADO`; *OpenAI*: GPT Image 2 `FLAGSHIP`, GPT Image 1 `LEGADO`. A lista muda conforme a ferramenta: Gemini 2.5 Pro em Copies e Páginas, GPT-5 em Carrosséis e Gemini 2.5 Flash em Vídeos.
- **Busca:** tem o atalho ⌘K.
- **Rodapé do menu:** mostra o nome do usuário e o papel ("Administrador"). Em Conta aparece também "Configurações".
- **Modo escuro:** o Dashboard tem versão escura completa.
- **Avisos (toasts):** "10 fotos geradas!", "2 thumbnails geradas", "Página exportada!", "Geração concluída".

### Dashboard
- **Descrições dos cards:**
  - Criativos: "Imagens que vendem em segundos"
  - Carrosséis: "Slides que educam e convertem"
  - Vídeos com IA: "Vídeos prontos para qualquer plataforma"
  - Thumbnails: "Capas que atraem e geram cliques"
  - Influencer IA: "Avatares que geram conteúdo realista"
  - Robô de Copy: "Copies persuasivas que vendem 24/7"
  - Páginas: "Páginas completas em poucos cliques"
  - Slides: "Apresentações que impressionam"
- Fotos Pro não aparece na grade do Dashboard, só no menu.
- **Grade:** tem botão para alternar entre grade e lista.
- **Cards de números:** cada um mostra "Sem dados ainda" quando está vazio. O de plano mostra "Free / Plano gratuito".

### Criativos
- **Tela inicial:** "CRIATIVOS · IA / O que você quer criar hoje?" com duas opções, "Selecionar modelo" e "Clonar" (com o selo `RECOMENDADO`).
- **Lote interrompido:** aparece o aviso "Lote anterior interrompido — 0 prontos, 24 pendentes", com os botões **Descartar** e **Retomar**. Os itens aguardando aparecem como "NA FILA".
- **Resultados:** a seção "Ativos de Performance" mostra "4 criativos · clique em Salvar para guardar na biblioteca". Cada card tem Baixar, Salvar, Editar e Excluir.

### Páginas
- **Selo e importação:** a tela tem o selo "SURREAL PAGE ARCHITECT". O modal **Importar HTML** aceita enviar um arquivo ou colar o código.
- **Prévia de template:** tem alternância entre computador, tablet e celular e o botão **"Usar este"**.
- **Galeria de templates:** cada template tem o botão "Remixar".

### Thumbnails
- **Passos:** um indicador mostra três etapas.
- **Estados:** "Pronto para gerar / Preencha os campos à esquerda e clique em Gerar" e "Extraindo DNA visual da capa...".
- **Resultado:** cada imagem traz a etiqueta "16:9 · 2K" e um botão **Prompt**, que copia o prompt usado.

### Fotos Pro
- **Busca:** "Buscar modelo por nome, descrição ou categoria". Os cards mostram curtidas e número de usos.
- **Sessão:** "Suas fotos estão prontas", com os botões Nova sessão e Baixar todas.
- **Quantidade:** controle deslizante de 1 a 10 fotos, começando em 4.

### Influencer IA
- **Passos:** o passo 1 de 4 ("Como criar?") e o passo 2 ("Identidade") têm barra de progresso.
- **Perfil do influencer:** tem os atalhos Gerar mais, Criativo, Carrossel, Vídeo UGC e Baixar tudo, mais a seção "Usar este influencer em".

### Vídeos
- **Geração:** a tela mostra "Criando seu vídeo" e o aviso "Veo 3 gera áudio nativo: sons ambientes e até diálogos".
- **Resultado:** o cabeçalho traz o resumo do vídeo (ex.: "9:16 · 1× 8s · realista").

### Copies
- **Progresso:** "Passo 2 de 6".
- **Tipos de abordagem:**
  - Diagnóstica: "revela o problema real, quebra crenças e prepara o desejo".
  - Persuasiva: "conecta dor, desejo, mecanismo, prova e CTA para levar à ação".
- **Etiquetas dos copywriters:**
  - Hormozi: Value Stack, Direto, Lógica.
  - Halbert: Storytelling, Emocional, Clássico.
  - Ogilvy: Autoridade, Pesquisa, Premium.
  - Brunson: Funil, Hero Journey, Movimento.
  - Kennedy: Resposta Direta, Urgência, Hard sell.
  - Há outros cards, um deles com ícone de ímã, e o "BR".
- **Ângulos:** cada card mostra **Tensão**, **Promessa** e **Evitar**.

### Oferta e operação (vídeos 3 e 4)
- **Planos:**
  - Básico: R$ 47/mês (riscado: R$ 149), com "Uso ilimitado da plataforma" e "Integração direta BYOK".
  - Premium: R$ 147/mês, com o selo "Mais popular", "Sem necessidade de API" e "1.000 créditos iniciais".
- **Bônus da oferta:**
  1. Painel administrativo (R$ 797).
  2. Página de vendas white label (R$ 497).
  3. Aulas de implementação.
  4. O quarto bônus não aparece.
- **O pacote vendido inclui:** código React completo, dashboard do cliente final e painel admin, as 9 ferramentas, página validada (ROAS 3,10), aulas e nenhum royalty.
- **Pagamentos:** além da Hotmart, as notificações de venda nos vídeos são da **Doppus**. O webhook "outro" do sistema cobre essa plataforma por enquanto.
