-- F1 — Radar de ofertas (plano "Lança + Low Ticket OS", seções 6, 7 e 14.6)
-- O admin sobe o CSV da mineração (feita fora do app, 2x por semana) e o app mostra o que subiu.
-- Nenhum número derivado fica salvo: as variações saem da view radar_offers na hora da consulta.
-- O radar inteiro é do plano de topo (plans.radar); os outros planos só veem a data da última atualização.

-- Plano de topo -------------------------------------------------------------------------------
alter table public.plans add column radar boolean not null default false;

insert into public.plans (id, name, description, price_cents, byok, initial_credits, monthly_credits, tools, highlight, active, sort, radar)
select 'pro', 'Pro', '300 créditos por mês, as 9 ferramentas e o radar de ofertas inteiro, atualizado 2x por semana',
  19700, false, 300, 300, tools, false, true, 3, true
from public.plans where id = 'premium'
on conflict (id) do nothing;

-- Quem vê o radar: admin ou cliente ativo num plano com radar
create or replace function public.has_radar()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p left join plans pl on pl.id = p.plan_id
    where p.id = auth.uid() and (p.role = 'admin' or (coalesce(pl.radar, false) and p.status = 'active'))
  );
$$;
revoke all on function public.has_radar() from public;
grant execute on function public.has_radar() to authenticated;

-- Mineração -----------------------------------------------------------------------------------
create table public.mining_runs (
  id          uuid primary key default gen_random_uuid(),
  file_name   text not null,
  notes       text not null default '',
  rows_count  integer not null default 0,
  min_date    date,
  max_date    date,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.mining_snapshots (
  id               bigint generated always as identity primary key,
  run_id           uuid references public.mining_runs(id) on delete set null,
  data             date not null,
  oferta           text not null check (length(oferta) between 1 and 200),
  anunciante       text not null check (length(anunciante) between 1 and 200),
  page_id          text not null check (page_id ~ '^[0-9]{1,30}$'),
  -- A chave da oferta é o page_id mais o nome: a mesma chave em datas diferentes forma uma linha do gráfico
  offer_key        text generated always as (page_id || ':' || lower(btrim(oferta))) stored,
  nicho            text not null default '',
  anuncios_ativos  integer not null check (anuncios_ativos >= 0),
  familias_vivas   integer check (familias_vivas >= 0),
  variantes_14d    integer check (variantes_14d >= 0),
  idade_dias       integer check (idade_dias >= 0),
  preco            numeric(10, 2) check (preco >= 0),
  link_ad_library  text not null check (link_ad_library like 'https://www.facebook.com/ads/library/%'),
  created_at       timestamptz not null default now(),
  -- Subir de novo a mesma data e oferta substitui a linha (upsert), sem duplicar
  unique (data, offer_key)
);
create index mining_snapshots_key_date on public.mining_snapshots (offer_key, data desc);
create index mining_snapshots_date on public.mining_snapshots (data);

alter table public.mining_runs enable row level security;
alter table public.mining_snapshots enable row level security;

create policy "mining runs admin" on public.mining_runs for all using (is_admin()) with check (is_admin());
create policy "mining snapshots read by plan" on public.mining_snapshots for select using (has_radar());
create policy "mining snapshots admin write" on public.mining_snapshots for insert with check (is_admin());
create policy "mining snapshots admin update" on public.mining_snapshots for update using (is_admin()) with check (is_admin());
create policy "mining snapshots admin delete" on public.mining_snapshots for delete using (is_admin());

-- Uma linha por oferta com a leitura mais recente e a variação desde a leitura anterior.
-- security_invoker: a view respeita o RLS de quem consulta (sem plano com radar, volta vazia).
create view public.radar_offers with (security_invoker = true) as
with last_run as (select max(data) as d from public.mining_snapshots),
prev_run as (select max(data) as d from public.mining_snapshots where data < (select d from last_run)),
s as (
  select ms.*,
    row_number() over (partition by offer_key order by data desc) as rn,
    min(data) over (partition by offer_key) as first_seen,
    max(data) over (partition by offer_key) as last_seen
  from public.mining_snapshots ms
)
select
  cur.offer_key, cur.oferta, cur.anunciante, cur.page_id, cur.nicho, cur.link_ad_library,
  cur.data as ultima_data, cur.anuncios_ativos, cur.familias_vivas, cur.variantes_14d, cur.idade_dias, cur.preco,
  prev.data as anterior_data,
  prev.anuncios_ativos as anterior_ativos,
  cur.anuncios_ativos - prev.anuncios_ativos as variacao,
  case when prev.anuncios_ativos > 0
    then round(100.0 * (cur.anuncios_ativos - prev.anuncios_ativos) / prev.anuncios_ativos, 1) end as variacao_pct,
  cur.first_seen as primeira_data,
  (cur.first_seen = (select d from last_run) and (select d from prev_run) is not null) as nova,
  (cur.last_seen < (select d from last_run)) as sumiu
from s cur
left join s prev on prev.offer_key = cur.offer_key and prev.rn = 2
where cur.rn = 1;

grant select on public.radar_offers to authenticated;

-- Data da última atualização: todo cliente logado vê (é o que aparece no radar desfocado)
create or replace function public.radar_status()
returns table (last_date date, last_upload timestamptz, offers integer)
language sql stable security definer set search_path = public as $$
  select (select max(data) from mining_snapshots),
         (select max(created_at) from mining_runs),
         (select count(distinct offer_key)::int from mining_snapshots where data = (select max(data) from mining_snapshots));
$$;
revoke all on function public.radar_status() from public;
grant execute on function public.radar_status() to authenticated;
