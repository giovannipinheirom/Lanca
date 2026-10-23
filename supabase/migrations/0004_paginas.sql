-- Fase 5: Páginas (landing pages)
-- Páginas do cliente (HTML), publicação por link (/p/<slug>), templates com HTML
-- e cobrança das edições com IA (cada edição custa créditos avulsos, sem criar geração).

create table public.pages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  name        text not null default 'Página sem nome',
  html        text not null default '' check (length(html) <= 800000),
  slug        text unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,59}$'),
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index pages_user on public.pages (user_id, updated_at desc);

alter table public.pages enable row level security;
create policy "pages own" on public.pages for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "pages admin read" on public.pages for select using (is_admin());

-- Página publicada: qualquer pessoa (até sem login) lê só o nome e o HTML pelo link
create or replace function public.published_page(p_slug text)
returns table (name text, html text)
language sql stable security definer set search_path = public as $$
  select p.name, p.html from pages p
  join profiles pr on pr.id = p.user_id
  where p.slug = lower(p_slug) and p.published and pr.status = 'active';
$$;
grant execute on function public.published_page(text) to anon, authenticated;

-- Templates de página guardam o HTML pronto
alter table public.templates add column html text;

-- Edição com IA (Páginas): desconta créditos sem criar geração.
-- Admin e planos BYOK não pagam. Quem só tem gerações grátis não edita com IA.
create or replace function public.charge_tool_credits(p_user uuid, p_tool text, p_cost integer, p_reason text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  acc record;
  p profiles;
  pl plans;
begin
  select * into acc from tool_access(p_user, p_tool);
  if acc.status in ('locked', 'disabled') then raise exception 'TOOL_LOCKED'; end if;
  select * into p from profiles where id = p_user for update;
  if p.status = 'blocked' then raise exception 'USER_BLOCKED'; end if;
  if p.role = 'admin' then return 0; end if;
  if acc.status = 'trial' then raise exception 'EDIT_NEEDS_ACCESS'; end if;
  select * into pl from plans where id = p.plan_id;
  if coalesce(pl.byok, false) or p_cost <= 0 then return 0; end if;
  if p.credits < p_cost then raise exception 'NO_CREDITS'; end if;
  update profiles set credits = credits - p_cost where id = p_user;
  insert into credit_ledger (user_id, delta, reason, ref) values (p_user, -p_cost, p_reason, p_tool);
  return p_cost;
end;
$$;
revoke execute on function public.charge_tool_credits(uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.charge_tool_credits(uuid, text, integer, text) to service_role;
