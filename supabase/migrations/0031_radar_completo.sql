-- Radar completo (pedido de 16/11/2026).
-- 1) Mineração: duas colunas opcionais por oferta e leitura: o link de um anúncio dela na Biblioteca de Anúncios
--    e o site de destino desse anúncio. O CSV antigo (sem elas) continua valendo.
-- 2) Minha lista: o cliente guarda ofertas do radar para acompanhar, com status e nota (só ele vê as dele).

alter table public.mining_snapshots
  add column link_anuncio text check (link_anuncio is null or (link_anuncio like 'https://www.facebook.com/ads/library/%' and length(link_anuncio) <= 500)),
  add column url_destino text check (url_destino is null or (url_destino ~ '^https?://[^\s]+$' and length(url_destino) <= 500));

create table public.radar_watch (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  offer_key   text not null check (length(offer_key) between 3 and 260),
  status      text not null default 'acompanhando' check (status in ('acompanhando', 'testando', 'descartada')),
  nota        text not null default '' check (length(nota) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, offer_key)
);
alter table public.radar_watch enable row level security;
create policy "radar watch own" on public.radar_watch for all using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.radar_watch to authenticated;
