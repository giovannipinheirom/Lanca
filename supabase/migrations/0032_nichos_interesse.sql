-- Nichos de interesse (17/11/2026): o cliente escolhe os nichos que quer acompanhar e o radar prioriza esses
-- nichos nas 3 da semana, nos filtros e nos alertas. Coluna do próprio perfil (o cliente edita a dele).
alter table public.profiles
  add column nichos_interesse text[] not null default '{}'
  check (cardinality(nichos_interesse) <= 20);
comment on column public.profiles.nichos_interesse is 'Nichos que o cliente quer acompanhar no radar (até 20).';
