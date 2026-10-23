-- Fase 2: Criativos
-- Galeria de modelos (templates) por ferramenta, favoritos e permissões das gerações.

create table public.templates (
  id          uuid primary key default gen_random_uuid(),
  tool_id     text not null references public.tools(id) on delete cascade,
  name        text not null,
  category    text not null default 'anúncio',
  image_url   text not null,
  -- Orientação extra para a IA ao remixar (opcional)
  prompt      text not null default '',
  uses        integer not null default 0,
  sort        integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create index templates_tool on public.templates (tool_id, sort);

create table public.template_favorites (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  template_id  uuid not null references public.templates(id) on delete cascade,
  primary key (user_id, template_id)
);

alter table public.templates enable row level security;
alter table public.template_favorites enable row level security;

create policy "templates read" on public.templates for select using (auth.uid() is not null and (active or is_admin()));
create policy "templates admin" on public.templates for all using (is_admin()) with check (is_admin());
create policy "favorites own" on public.template_favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Contador de uso (chamado pela Edge Function ao remixar um modelo)
create or replace function public.bump_template_use(p_template uuid)
returns void language sql security definer set search_path = public as $$
  update templates set uses = uses + 1 where id = p_template;
$$;
revoke execute on function public.bump_template_use(uuid) from public, anon, authenticated;
grant execute on function public.bump_template_use(uuid) to service_role;

-- Imagens dos modelos: leitura pública, envio só pelo admin
insert into storage.buckets (id, name, public) values ('templates', 'templates', true) on conflict do nothing;
create policy "templates files admin" on storage.objects for all
  using (bucket_id = 'templates' and is_admin())
  with check (bucket_id = 'templates' and is_admin());
