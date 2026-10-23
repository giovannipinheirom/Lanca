-- Fase 7: Influencer IA e Vídeos
-- Influencers (avatar consistente com "DNA" e galeria de fotos). Os vídeos ficam em generations
-- (tool_id = 'videos', kind = 'video'), com o andamento da geração em content.

create table public.influencers (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  name        text not null,
  niche       text not null default '',
  bio         text not null default '',
  age         integer check (age between 18 and 90),
  gender      text not null default '',
  appearance  text not null default '',
  -- "DNA do Avatar": descrição estruturada usada em todas as gerações para manter o mesmo rosto
  dna         jsonb not null default '{}'::jsonb,
  -- Fotos de referência enviadas pelo cliente (links do Storage)
  refs        text[] not null default '{}',
  -- Galeria: [{ url, tag, generation_id }]
  photos      jsonb not null default '[]'::jsonb,
  cover_url   text,
  -- Influencer "pronto" da plataforma (aba Usar pronto). Só o admin publica.
  public      boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index influencers_user on public.influencers (user_id, updated_at desc);

alter table public.influencers enable row level security;
create policy "influencers own" on public.influencers for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "influencers public read" on public.influencers for select using (public and auth.uid() is not null);
create policy "influencers admin read" on public.influencers for select using (is_admin());

-- Cliente não publica influencer na biblioteca da plataforma
create or replace function public.influencers_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.public and auth.uid() is not null and not is_admin() then
    new.public := false;
  end if;
  return new;
end;
$$;
create trigger influencers_guard before insert or update on public.influencers
  for each row execute function public.influencers_guard();
