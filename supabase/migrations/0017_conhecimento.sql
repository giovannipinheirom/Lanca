-- F3 — Contexto nas 9 ferramentas (plano "Lança + Low Ticket OS", seções 4, 7 e 9)
-- Quando uma ferramenta é usada de dentro de uma oferta, o servidor monta o prompt com o DNA dela, os padrões
-- aprendidos e a base de conhecimento do OS; a geração fica com offer_id e cada criativo declara a hipótese dele.

-- Ações de IA do método (análise, modelagem, consultor) moram em tools para usar start_generation (cobrança e
-- estorno), mas não são ferramentas: o app só lista kind = 'tool'.
alter table public.tools add column kind text not null default 'tool' check (kind in ('tool', 'action'));

-- Base de conhecimento: os textos das skills do OS usados nos prompts, editáveis pelo admin sem mexer no código.
-- Só o servidor lê (chave de serviço); o cliente nunca vê os prompts.
create table public.knowledge_docs (
  key        text primary key check (key ~ '^[a-z0-9-]{2,60}$'),
  titulo     text not null,
  conteudo   text not null default '' check (length(conteudo) <= 20000),
  ativo      boolean not null default true,
  sort       integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.knowledge_docs enable row level security;
create policy "knowledge admin" on public.knowledge_docs for all using (is_admin()) with check (is_admin());

insert into public.knowledge_docs (key, titulo, conteudo, sort) values
('regras-os', 'Regras do método (valem para tudo)', $md$
- Nunca inventar prova: depoimento, número de vendas, resultado de cliente, avaliação, urgência ou escassez que não exista. O que faltar fica como [INSERIR ...].
- Separar sempre FATOS (o que está no material ou nos números), HIPÓTESES (o que achamos e como testar) e DECISÃO, com a CONFIANÇA em %.
- Etiquetas de evidência em cada afirmação de análise: [VISTO] quando aparece no material, [INFERIDO] quando é dedução, [FALTA DADO] quando não dá para saber.
- Modelar o mecanismo, nunca copiar texto, imagem ou marca de terceiros.
- Sem promessa de faturamento, de cura ou garantida. Cuidado com saúde, renda, antes/depois e corpo (políticas da Meta).
$md$, 1),
('offer-gate', 'Offer Gate (G2)', $md$
Uma oferta própria só passa quando: a promessa é específica (resultado, prazo ou situação); o mecanismo explica por que funciona e é diferente do de referência; o avatar está definido (quem é, onde está, o que já tentou); nenhuma alegação vem sem prova; não há risco de compliance.
$md$, 2),
('low-ticket', 'Low ticket no Meta Ads', $md$
Oferta de entrada barata (R$ 10 a R$ 47), decisão por impulso, página curta, checkout com order bump e upsell. O lucro vem do ticket médio (bump + upsell), não do produto principal sozinho. O criativo carrega a venda: gancho nos 3 primeiros segundos, uma dor só, uma promessa só.
$md$, 3);

-- Hipótese que cada criativo declara (seção 4): ângulo, nível de consciência, hipótese e "refutada se"
create table public.hypotheses (
  id            uuid primary key default gen_random_uuid(),
  offer_id      uuid not null references public.offers(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  generation_id uuid references public.generations(id) on delete set null,
  angulo        text not null default '' check (length(angulo) <= 300),
  consciencia   text not null default '' check (length(consciencia) <= 40),
  hipotese      text not null check (length(btrim(hipotese)) between 1 and 1000),
  refutada_se   text not null default '' check (length(refutada_se) <= 500),
  status        text not null default 'aberta' check (status in ('aberta', 'confirmada', 'refutada')),
  created_at    timestamptz not null default now()
);
create index hypotheses_offer on public.hypotheses (offer_id, created_at desc);
alter table public.hypotheses enable row level security;
create policy "hypotheses read" on public.hypotheses for select using (user_id = auth.uid() or is_admin());
create policy "hypotheses insert own" on public.hypotheses for insert
  with check (user_id = auth.uid() and exists (select 1 from offers o where o.id = offer_id and o.user_id = auth.uid()));
create policy "hypotheses update own" on public.hypotheses for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update, delete on public.hypotheses from authenticated, anon;
grant insert (offer_id, user_id, angulo, consciencia, hipotese, refutada_se) on public.hypotheses to authenticated;
grant update (status, angulo, hipotese, refutada_se) on public.hypotheses to authenticated;

alter table public.generations add column hypothesis_id uuid references public.hypotheses(id) on delete set null;
