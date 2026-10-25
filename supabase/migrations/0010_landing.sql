-- Landing page de vendas do sistema (/oferta), editável em Administração > Landing page.
-- Uma linha só; o conteúdo fica em jsonb e o que estiver vazio usa o texto padrão do app
-- (src/lib/landing.ts), então dá para mudar só a VSL e o link do botão.
create table public.landing_page (
  id          integer primary key default 1 check (id = 1),
  content     jsonb not null default '{}',
  updated_at  timestamptz not null default now()
);
alter table public.landing_page enable row level security;
create policy "landing read" on public.landing_page for select using (true);
create policy "landing admin" on public.landing_page for all using (is_admin()) with check (is_admin());
insert into public.landing_page (id) values (1) on conflict do nothing;
