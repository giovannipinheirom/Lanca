-- F5 — Resultados e consultor (plano, seções 4, 5, 7 e 14.8)
-- O cliente sobe os CSVs do Gerenciador de Anúncios e da Utmify; as métricas e a economia são calculadas em código
-- (supabase/functions/_shared/economics.ts, o mesmo arquivo no navegador e no servidor). O consultor (IA) só escreve
-- FATOS / HIPÓTESES / DECISÃO / CONFIANÇA em cima dos números que recebe. Abaixo do mínimo de dados, nem chama a IA.

alter table public.offers add column prelaunch jsonb not null default '{}'::jsonb; -- checklist do G3 em andamento
grant update (prelaunch) on public.offers to authenticated;

create table public.experiments (
  id         uuid primary key default gen_random_uuid(),
  offer_id   uuid not null references public.offers(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  nome       text not null check (length(btrim(nome)) between 1 and 120),
  inicio     date not null default current_date,
  fim        date,
  orcamento  numeric(12, 2) check (orcamento >= 0),
  status     text not null default 'ativo' check (status in ('ativo', 'encerrado')),
  created_at timestamptz not null default now()
);
create index experiments_offer on public.experiments (offer_id, created_at desc);

create table public.experiment_metrics (
  id            bigint generated always as identity primary key,
  experiment_id uuid not null references public.experiments(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  data          date not null,
  fonte         text not null check (fonte in ('gerenciador', 'utmify')),
  anuncio       text not null default '' check (length(anuncio) <= 300),
  gasto         numeric(12, 2) not null default 0 check (gasto >= 0),
  impressoes    integer not null default 0 check (impressoes >= 0),
  cliques       integer not null default 0 check (cliques >= 0),
  checkouts     integer not null default 0 check (checkouts >= 0),
  vendas        integer not null default 0 check (vendas >= 0),
  receita       numeric(12, 2) not null default 0 check (receita >= 0),
  linha         jsonb not null default '{}'::jsonb,  -- a linha bruta do CSV, para conferência
  created_at    timestamptz not null default now(),
  -- Subir o mesmo relatório de novo substitui as linhas, sem somar duas vezes
  unique (experiment_id, fonte, data, anuncio)
);

create table public.decisions (
  id            uuid primary key default gen_random_uuid(),
  offer_id      uuid not null references public.offers(id) on delete cascade,
  experiment_id uuid references public.experiments(id) on delete set null,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  decisao       text not null check (decisao in ('continuar', 'matar', 'escalar', 'coletar_dados')),
  motivo        text not null default '' check (length(motivo) <= 4000),
  acao          text not null default '' check (length(acao) <= 2000),
  confianca     integer not null default 0 check (confianca between 0 and 100),
  por_que_nao   text not null default '' check (length(por_que_nao) <= 2000),
  fatos         jsonb not null default '[]'::jsonb,
  hipoteses     jsonb not null default '[]'::jsonb,
  metricas      jsonb not null default '{}'::jsonb, -- retrato dos números usados na decisão
  origem        text not null default 'cliente' check (origem in ('consultor', 'cliente')),
  generation_id uuid references public.generations(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index decisions_offer on public.decisions (offer_id, created_at desc);

alter table public.experiments enable row level security;
alter table public.experiment_metrics enable row level security;
alter table public.decisions enable row level security;

create policy "experiments own" on public.experiments for select using (user_id = auth.uid() or is_admin());
create policy "experiments insert own" on public.experiments for insert
  with check (user_id = auth.uid() and exists (select 1 from offers o where o.id = offer_id and o.user_id = auth.uid()));
create policy "experiments update own" on public.experiments for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "metrics own" on public.experiment_metrics for select using (user_id = auth.uid() or is_admin());
create policy "metrics insert own" on public.experiment_metrics for insert
  with check (user_id = auth.uid() and exists (select 1 from experiments e where e.id = experiment_id and e.user_id = auth.uid()));
create policy "metrics update own" on public.experiment_metrics for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Decisões do cliente entram pelo navegador; as do consultor, pela Edge Function advise (chave de serviço)
create policy "decisions own" on public.decisions for select using (user_id = auth.uid() or is_admin());
create policy "decisions insert own" on public.decisions for insert
  with check (user_id = auth.uid() and origem = 'cliente' and exists (select 1 from offers o where o.id = offer_id and o.user_id = auth.uid()));

revoke insert, update, delete on public.experiments, public.experiment_metrics, public.decisions from authenticated, anon;
grant insert (offer_id, user_id, nome, inicio, orcamento) on public.experiments to authenticated;
grant update (nome, fim, orcamento, status) on public.experiments to authenticated;
grant insert (experiment_id, user_id, data, fonte, anuncio, gasto, impressoes, cliques, checkouts, vendas, receita, linha) on public.experiment_metrics to authenticated;
grant update (gasto, impressoes, cliques, checkouts, vendas, receita, linha) on public.experiment_metrics to authenticated;
grant insert (offer_id, experiment_id, user_id, decisao, motivo, acao, confianca, por_que_nao, origem) on public.decisions to authenticated;

-- Consultor: ação de IA de texto, 1 crédito, do Premium para cima (seção 8)
insert into public.tools (id, name, description, credit_cost, free_trials, price_cents, sort, kind, included_credits, recurring, pitch)
values ('consultor', 'Consultor', 'Continuar, matar ou escalar, com motivo, ação, confiança e "por que NÃO escalar?"', 1, 0, null, 103, 'action', 0, false, '')
on conflict (id) do nothing;
update public.plans set tools = array(select distinct unnest(tools || array['consultor'])) where id in ('premium', 'pro');
