-- Nome da plataforma: Hub IA -> Lança (26/10/2026). Ícone novo (raio) em public/favicon.svg.
-- Só troca se o nome ainda for o de fábrica, para não apagar um nome definido em Administração > Marca.
alter table public.branding alter column app_name set default 'Lança';
update public.branding set app_name = 'Lança', updated_at = now() where app_name = 'Hub IA';
