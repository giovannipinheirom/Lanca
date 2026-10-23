-- Fase 6: Carrosséis ("Fábrica de Carrosséis")
-- Cada carrossel guarda os slides em JSON (camadas de texto/imagem/forma com posição e estilo).

create table public.carousels (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  name        text not null default 'Novo carrossel',
  template    text not null default 'storytelling',
  format      text not null default '4:5' check (format in ('1:1', '4:5', '9:16', '3:4', '16:9')),
  data        jsonb not null default '{}'::jsonb check (pg_column_size(data) <= 1000000),
  caption     text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index carousels_user on public.carousels (user_id, updated_at desc);

alter table public.carousels enable row level security;
create policy "carousels own" on public.carousels for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "carousels admin read" on public.carousels for select using (is_admin());
