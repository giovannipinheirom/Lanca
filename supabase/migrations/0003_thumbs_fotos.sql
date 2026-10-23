-- Fase 3: Thumbnails e Fotos Pro
-- Os modelos ganham descrição (aparece nos cards do Fotos Pro) e contador de curtidas.

alter table public.templates add column if not exists description text not null default '';
alter table public.templates add column if not exists likes integer not null default 0;

-- Mantém "likes" igual ao número de favoritos (o cliente só enxerga os próprios favoritos)
create or replace function public.sync_template_likes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update templates set likes = likes + 1 where id = new.template_id;
  else
    update templates set likes = greatest(0, likes - 1) where id = old.template_id;
  end if;
  return null;
end;
$$;

drop trigger if exists template_favorites_likes on public.template_favorites;
create trigger template_favorites_likes
  after insert or delete on public.template_favorites
  for each row execute function public.sync_template_likes();

update public.templates t set likes = (select count(*) from public.template_favorites f where f.template_id = t.id);

-- Fotos Pro agora vem ativa (Thumbnails já estava)
update public.tools set description = 'Fotos profissionais mantendo sua identidade' where id = 'fotos';
