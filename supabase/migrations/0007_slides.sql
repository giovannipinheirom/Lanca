-- Fase 8: Slides ("Slides Dopaminérgicos")
-- Reaproveita a tabela dos carrosséis (mesmo motor de slides), separando pelo tipo.

alter table public.carousels add column kind text not null default 'carrossel' check (kind in ('carrossel', 'slides'));
create index carousels_user_kind on public.carousels (user_id, kind, updated_at desc);

-- A ferramenta deixa de ser "Em breve"
update public.tools set coming_soon = false where id = 'slides';
