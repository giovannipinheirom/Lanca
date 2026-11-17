-- SETUP COMPLETO DO BANCO (Fases 1 a 8)
-- Cole tudo no SQL Editor do Supabase e clique em Run. Rode uma vez só, num projeto novo.
-- Gerado a partir de supabase/migrations/0001 a 0022. Quem já rodou uma versão anterior: rode só os arquivos novos de supabase/migrations (0004, 0005...).

-- ========== supabase/migrations/0001_base.sql ==========
-- Fase 1: base da plataforma
-- Perfis, planos, ferramentas, créditos, biblioteca, chaves de API (BYOK),
-- white label, treinamentos e integração de pagamentos.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------

create table public.tools (
  id            text primary key,              -- criativos, carrosseis, videos...
  name          text not null,
  description   text not null default '',
  enabled       boolean not null default true,
  coming_soon   boolean not null default false,
  credit_cost   integer not null default 1,    -- créditos por geração (plano com créditos)
  free_trials   integer not null default 0,    -- gerações grátis para quem não tem a ferramenta
  price_cents   integer,                       -- preço avulso (upsell)
  checkout_url  text,                          -- link de compra exibido no cadeado
  sort          integer not null default 0
);

create table public.plans (
  id               text primary key,           -- free, basico, premium...
  name             text not null,
  description      text not null default '',
  price_cents      integer not null default 0,
  byok             boolean not null default false,  -- cliente usa a própria chave de API
  initial_credits  integer not null default 0,      -- créditos ao entrar no plano
  monthly_credits  integer not null default 0,      -- créditos a cada renovação
  tools            text[] not null default '{}',    -- ferramentas incluídas
  checkout_url     text,
  highlight        boolean not null default false,
  active           boolean not null default true,
  sort             integer not null default 0
);

-- ---------------------------------------------------------------------------
-- Usuários
-- ---------------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text not null default '',
  avatar_url  text,
  role        text not null default 'user' check (role in ('user', 'admin')),
  status      text not null default 'active' check (status in ('active', 'blocked')),
  plan_id     text references public.plans(id) default 'free',
  credits     integer not null default 0 check (credits >= 0),
  created_at  timestamptz not null default now()
);

-- Ferramentas compradas avulsas ou liberadas pelo admin
create table public.user_tools (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  tool_id     text not null references public.tools(id) on delete cascade,
  source      text not null default 'admin' check (source in ('admin', 'purchase')),
  created_at  timestamptz not null default now(),
  primary key (user_id, tool_id)
);

create table public.credit_ledger (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  delta       integer not null,
  reason      text not null,
  ref         text,
  created_at  timestamptz not null default now()
);

-- Tudo o que as ferramentas geram. "saved" = aparece na Biblioteca.
create table public.generations (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.profiles(id) on delete cascade,
  tool_id        text not null references public.tools(id),
  title          text not null default '',
  kind           text not null default 'image' check (kind in ('image', 'video', 'text', 'page', 'carousel', 'slides')),
  file_url       text,
  thumb_url      text,
  content        jsonb,
  mode           text not null check (mode in ('plan', 'tool', 'trial', 'admin')),
  credits_spent  integer not null default 0,
  saved          boolean not null default false,
  -- "Excluir" só esconde: a linha continua contando para as gerações grátis
  hidden         boolean not null default false,
  created_at     timestamptz not null default now()
);
create index generations_user_created on public.generations (user_id, created_at desc);

-- Chaves de API do cliente (BYOK). O texto cifrado só é lido pelas Edge Functions.
create table public.api_keys (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  provider    text not null check (provider in ('openai', 'google')),
  ciphertext  text not null,
  last4       text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, provider)
);

-- ---------------------------------------------------------------------------
-- Operação (admin)
-- ---------------------------------------------------------------------------

create table public.branding (
  id             integer primary key default 1 check (id = 1),
  app_name       text not null default 'Hub IA',
  tagline        text not null default 'Seu hub de geração com IA',
  logo_url       text,
  primary_color  text not null default '#3b5bfd',
  accent_color   text not null default '#7c3aed',
  font_display   text not null default 'Sora',
  support_url    text,
  updated_at     timestamptz not null default now()
);

create table public.trainings (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text not null default '',
  video_url   text not null,
  sort        integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Produto da Hotmart/Kiwify/Ticto/Stripe -> o que a compra libera
create table public.payment_products (
  id                   uuid primary key default gen_random_uuid(),
  provider             text not null check (provider in ('hotmart', 'kiwify', 'ticto', 'stripe', 'outro')),
  external_product_id  text not null,
  label                text not null default '',
  grant_type           text not null check (grant_type in ('plan', 'tool', 'credits')),
  grant_value          text,          -- id do plano ou da ferramenta
  credits              integer not null default 0,
  active               boolean not null default true,
  unique (provider, external_product_id)
);

create table public.payment_events (
  id          bigint generated always as identity primary key,
  provider    text not null,
  event       text not null,
  email       text,
  product_id  text,
  status      text not null,            -- processed, ignored, error
  detail      text,
  payload     jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Funções auxiliares
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- Cria o perfil no cadastro. O primeiro usuário vira admin.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  first_user boolean;
  start_credits integer;
begin
  select not exists (select 1 from profiles) into first_user;
  select coalesce(initial_credits, 0) into start_credits from plans where id = 'free';
  insert into profiles (id, email, full_name, role, credits)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when first_user then 'admin' else 'user' end,
    coalesce(start_credits, 0)
  );
  if coalesce(start_credits, 0) > 0 then
    insert into credit_ledger (user_id, delta, reason) values (new.id, start_credits, 'Créditos iniciais');
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Usuário comum não pode mudar o próprio papel, plano, créditos ou status
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role;
    new.status := old.status;
    new.plan_id := old.plan_id;
    new.credits := old.credits;
    new.email := old.email;
  end if;
  return new;
end;
$$;

create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- Situação de acesso do usuário a uma ferramenta:
-- full (plano ou compra), trial (gerações grátis restantes), locked, disabled
create or replace function public.tool_access(p_user uuid, p_tool text)
returns table (status text, trials_left integer)
language plpgsql stable security definer set search_path = public as $$
declare
  t tools;
  p profiles;
  pl plans;
  used integer;
begin
  select * into t from tools where id = p_tool;
  select * into p from profiles where id = p_user;
  if t.id is null or p.id is null then
    return query select 'disabled'::text, 0; return;
  end if;
  if not t.enabled or t.coming_soon then
    return query select 'disabled'::text, 0; return;
  end if;
  if p.role = 'admin' then
    return query select 'full'::text, 0; return;
  end if;
  select * into pl from plans where id = p.plan_id;
  if p_tool = any(coalesce(pl.tools, '{}')) or exists (select 1 from user_tools where user_id = p_user and tool_id = p_tool) then
    return query select 'full'::text, 0; return;
  end if;
  select count(*) into used from generations where user_id = p_user and tool_id = p_tool and mode = 'trial';
  if used < t.free_trials then
    return query select 'trial'::text, t.free_trials - used; return;
  end if;
  return query select 'locked'::text, 0;
end;
$$;

-- Acesso do usuário logado a todas as ferramentas (usado pelo navegador)
create or replace function public.my_tool_access()
returns table (tool_id text, status text, trials_left integer)
language sql stable security definer set search_path = public as $$
  select t.id, a.status, a.trials_left
  from tools t cross join lateral tool_access(auth.uid(), t.id) a;
$$;

-- Chamado pelas Edge Functions antes de gerar. Confere acesso, desconta
-- créditos (planos sem BYOK) e registra a geração de forma atômica.
create or replace function public.start_generation(p_user uuid, p_tool text, p_title text default '', p_kind text default 'image')
returns public.generations
language plpgsql security definer set search_path = public as $$
declare
  acc record;
  p profiles;
  pl plans;
  t tools;
  cost integer := 0;
  gen_mode text;
  g generations;
begin
  select * into acc from tool_access(p_user, p_tool);
  if acc.status in ('locked', 'disabled') then
    raise exception 'TOOL_LOCKED';
  end if;
  select * into p from profiles where id = p_user for update;
  if p.status = 'blocked' then
    raise exception 'USER_BLOCKED';
  end if;
  select * into pl from plans where id = p.plan_id;
  select * into t from tools where id = p_tool;

  gen_mode := case
    when p.role = 'admin' then 'admin'
    when acc.status = 'trial' then 'trial'
    when p_tool = any(coalesce(pl.tools, '{}')) then 'plan'
    else 'tool' end;

  -- Gerações grátis e de admin não gastam crédito. Planos BYOK usam a chave do cliente.
  if gen_mode in ('plan', 'tool') and not coalesce(pl.byok, false) then
    cost := t.credit_cost;
    if p.credits < cost then
      raise exception 'NO_CREDITS';
    end if;
    update profiles set credits = credits - cost where id = p_user;
    insert into credit_ledger (user_id, delta, reason, ref) values (p_user, -cost, 'Geração: ' || t.name, p_tool);
  end if;

  insert into generations (user_id, tool_id, title, kind, mode, credits_spent)
  values (p_user, p_tool, p_title, p_kind, gen_mode, cost)
  returning * into g;
  return g;
end;
$$;

-- Devolve os créditos se a geração falhar
create or replace function public.refund_generation(p_generation uuid)
returns void language plpgsql security definer set search_path = public as $$
declare g generations;
begin
  select * into g from generations where id = p_generation;
  if g.id is null then return; end if;
  if g.credits_spent > 0 then
    update profiles set credits = credits + g.credits_spent where id = g.user_id;
    insert into credit_ledger (user_id, delta, reason, ref) values (g.user_id, g.credits_spent, 'Estorno de geração', g.tool_id);
  end if;
  delete from generations where id = g.id;
end;
$$;

-- Admin: ajusta créditos com registro no extrato
create or replace function public.admin_adjust_credits(p_user uuid, p_delta integer, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  update profiles set credits = greatest(0, credits + p_delta) where id = p_user;
  insert into credit_ledger (user_id, delta, reason) values (p_user, p_delta, coalesce(nullif(p_reason, ''), 'Ajuste do admin'));
end;
$$;

-- Admin: troca o plano e credita os créditos iniciais do novo plano
create or replace function public.admin_set_plan(p_user uuid, p_plan text)
returns void language plpgsql security definer set search_path = public as $$
declare pl plans;
begin
  if not is_admin() and auth.uid() is not null then raise exception 'FORBIDDEN'; end if;
  select * into pl from plans where id = p_plan;
  if pl.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  update profiles set plan_id = p_plan, credits = credits + pl.initial_credits where id = p_user;
  if pl.initial_credits > 0 then
    insert into credit_ledger (user_id, delta, reason, ref) values (p_user, pl.initial_credits, 'Créditos do plano ' || pl.name, p_plan);
  end if;
end;
$$;

-- Webhook de pagamento: soma créditos (compra de pacote ou renovação)
create or replace function public.grant_credits(p_user uuid, p_amount integer, p_reason text, p_ref text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_amount <= 0 then return; end if;
  update profiles set credits = credits + p_amount where id = p_user;
  insert into credit_ledger (user_id, delta, reason, ref) values (p_user, p_amount, p_reason, p_ref);
end;
$$;

-- Usado pelo painel do admin
create or replace view public.admin_overview with (security_invoker = true) as
select
  (select count(*) from profiles) as total_users,
  (select count(*) from profiles where status = 'active') as active_users,
  (select coalesce(sum(pl.price_cents), 0) from profiles p join plans pl on pl.id = p.plan_id where p.status = 'active') as mrr_cents,
  (select count(*) from generations where created_at > now() - interval '30 days') as generations_30d;

-- ---------------------------------------------------------------------------
-- Segurança (RLS)
-- ---------------------------------------------------------------------------

alter table public.tools enable row level security;
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.user_tools enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.generations enable row level security;
alter table public.api_keys enable row level security;
alter table public.branding enable row level security;
alter table public.trainings enable row level security;
alter table public.payment_products enable row level security;
alter table public.payment_events enable row level security;

-- Catálogo e marca: leitura pública (a tela de login usa a marca), escrita só admin
create policy "tools read" on public.tools for select using (true);
create policy "tools admin" on public.tools for all using (is_admin()) with check (is_admin());
create policy "plans read" on public.plans for select using (true);
create policy "plans admin" on public.plans for all using (is_admin()) with check (is_admin());
create policy "branding read" on public.branding for select using (true);
create policy "branding admin" on public.branding for all using (is_admin()) with check (is_admin());

create policy "trainings read" on public.trainings for select using (auth.uid() is not null and (published or is_admin()));
create policy "trainings admin" on public.trainings for all using (is_admin()) with check (is_admin());

create policy "profiles own read" on public.profiles for select using (id = auth.uid() or is_admin());
create policy "profiles own update" on public.profiles for update using (id = auth.uid() or is_admin());

create policy "user_tools read" on public.user_tools for select using (user_id = auth.uid() or is_admin());
create policy "user_tools admin" on public.user_tools for all using (is_admin()) with check (is_admin());

create policy "ledger read" on public.credit_ledger for select using (user_id = auth.uid() or is_admin());

create policy "generations read" on public.generations for select using (user_id = auth.uid() or is_admin());
create policy "generations update own" on public.generations for update using (user_id = auth.uid());
-- O cliente só altera título, "salvo" e "oculto"
revoke update on public.generations from authenticated;
grant update (title, saved, hidden) on public.generations to authenticated;

-- O navegador vê só provedor e final da chave; o texto cifrado fica restrito ao servidor
create policy "api_keys read own" on public.api_keys for select using (user_id = auth.uid());
create policy "api_keys delete own" on public.api_keys for delete using (user_id = auth.uid());
-- (a permissão de tabela inteira venceria uma restrição só de coluna, por isso revoga tudo e libera as colunas)
revoke all on public.api_keys from anon, authenticated;
grant select (user_id, provider, last4, created_at) on public.api_keys to authenticated;
grant delete on public.api_keys to authenticated;

create policy "payment_products admin" on public.payment_products for all using (is_admin()) with check (is_admin());
create policy "payment_events admin" on public.payment_events for select using (is_admin());

-- Funções só do servidor (Edge Functions com a chave de serviço). No Postgres toda função
-- nasce executável por PUBLIC, então é preciso revogar de public além de anon/authenticated.
revoke execute on function public.tool_access(uuid, text) from public, anon, authenticated;
revoke execute on function public.start_generation(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.refund_generation(uuid) from public, anon, authenticated;
revoke execute on function public.grant_credits(uuid, integer, text, text) from public, anon, authenticated;
revoke execute on function public.admin_set_plan(uuid, text) from public, anon;
revoke execute on function public.admin_adjust_credits(uuid, integer, text) from public, anon;
grant execute on function public.tool_access(uuid, text) to service_role;
grant execute on function public.start_generation(uuid, text, text, text) to service_role;
grant execute on function public.refund_generation(uuid) to service_role;
grant execute on function public.grant_credits(uuid, integer, text, text) to service_role;
grant execute on function public.admin_set_plan(uuid, text) to authenticated, service_role;
grant execute on function public.admin_adjust_credits(uuid, integer, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Armazenamento de arquivos (gerações e logos)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public) values ('generations', 'generations', true) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('branding', 'branding', true) on conflict do nothing;

create policy "generations files own" on storage.objects for all
  using (bucket_id = 'generations' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'generations' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "branding files admin" on storage.objects for all
  using (bucket_id = 'branding' and is_admin())
  with check (bucket_id = 'branding' and is_admin());

-- ---------------------------------------------------------------------------
-- Dados iniciais
-- ---------------------------------------------------------------------------

insert into public.tools (id, name, description, credit_cost, free_trials, price_cents, sort) values
  ('criativos',  'Criativos',     'Imagens que vendem em segundos',             2, 2, 9700, 1),
  ('carrosseis', 'Carrosséis',    'Slides que educam e convertem',              3, 1, 9700, 2),
  ('videos',     'Vídeos com IA', 'Vídeos prontos para qualquer plataforma',   20, 1, 9700, 3),
  ('thumbnails', 'Thumbnails',    'Capas que atraem e geram cliques',           2, 2, 4700, 4),
  ('paginas',    'Páginas',       'Páginas completas em poucos cliques',        5, 1, 9700, 5),
  ('copies',     'Robô de Copy',  'Copies persuasivas que vendem 24/7',         1, 2, 9700, 6),
  ('influencer', 'Influencer IA', 'Avatares que geram conteúdo realista',       5, 1, 9700, 7),
  ('fotos',      'Fotos Pro',     'Fotos profissionais mantendo sua identidade', 2, 2, 9700, 8),
  ('slides',     'Slides',        'Apresentações que impressionam',             3, 1, 9700, 9);
update public.tools set coming_soon = true where id = 'slides';

insert into public.plans (id, name, description, price_cents, byok, initial_credits, monthly_credits, tools, highlight, sort) values
  ('free',    'Free',    'Plano gratuito: teste as ferramentas com gerações grátis', 0,     false, 0,    0,    '{}', false, 0),
  ('basico',  'Básico',  'Uso ilimitado conectando sua própria chave de API',        4700,  true,  0,    0,    '{criativos,carrosseis,videos,thumbnails,paginas,copies,influencer,fotos,slides}', false, 1),
  ('premium', 'Premium', 'Sem precisar de API: créditos inclusos todo mês',          14700, false, 1000, 1000, '{criativos,carrosseis,videos,thumbnails,paginas,copies,influencer,fotos,slides}', true, 2);

insert into public.branding (id) values (1);

-- ========== supabase/migrations/0002_criativos.sql ==========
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

-- ========== supabase/migrations/0003_thumbs_fotos.sql ==========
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

-- ========== supabase/migrations/0004_paginas.sql ==========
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

-- ========== supabase/migrations/0005_carrosseis.sql ==========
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

-- ========== supabase/migrations/0006_influencer_videos.sql ==========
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

-- ========== supabase/migrations/0007_slides.sql ==========
-- Fase 8: Slides ("Slides Dopaminérgicos")
-- Reaproveita a tabela dos carrosséis (mesmo motor de slides), separando pelo tipo.

alter table public.carousels add column kind text not null default 'carrossel' check (kind in ('carrossel', 'slides'));
create index carousels_user_kind on public.carousels (user_id, kind, updated_at desc);

-- A ferramenta deixa de ser "Em breve"
update public.tools set coming_soon = false where id = 'slides';

-- ========== supabase/migrations/0008_precos.sql ==========
-- Preços, créditos e custos definidos com o dono em 23/10/2026
-- Base: custo real da API (Nano Banana 2 ≈ US$ 0,067/imagem; Omni Flash ≈ US$ 0,10/s de vídeo)
-- e 1 crédito ≈ R$ 0,24 para o cliente (Premium: R$ 119 / 500 créditos).

-- Planos: os dois com créditos (sem chave própria). O BYOK continua disponível para planos criados no admin.
update public.plans set
  price_cents = 3700, byok = false, initial_credits = 150, monthly_credits = 150,
  description = '150 créditos por mês para usar em todas as ferramentas, sem precisar de chave de API'
where id = 'basico';

update public.plans set
  price_cents = 11900, byok = false, initial_credits = 500, monthly_credits = 500,
  description = '500 créditos por mês em todas as ferramentas, sem precisar de chave de API'
where id = 'premium';

-- Créditos por geração (proporcionais ao custo da API) e 1 geração grátis por ferramenta (vídeo: nenhuma)
update public.tools set
  credit_cost = case id
    when 'criativos' then 5 when 'thumbnails' then 5 when 'fotos' then 5 when 'influencer' then 5
    when 'copies' then 2 when 'paginas' then 8 when 'carrosseis' then 2 when 'slides' then 3
    when 'videos' then 60 else credit_cost end,
  free_trials = case id when 'videos' then 0 else 1 end;

-- start_generation aceita um custo diferente do da ferramenta (ex.: imagem dentro de um carrossel
-- custa o mesmo que um criativo, não o preço do roteiro do carrossel)
drop function public.start_generation(uuid, text, text, text);
create function public.start_generation(p_user uuid, p_tool text, p_title text default '', p_kind text default 'image', p_cost integer default null)
returns public.generations
language plpgsql security definer set search_path = public as $$
declare
  acc record;
  p profiles;
  pl plans;
  t tools;
  cost integer := 0;
  gen_mode text;
  g generations;
begin
  select * into acc from tool_access(p_user, p_tool);
  if acc.status in ('locked', 'disabled') then
    raise exception 'TOOL_LOCKED';
  end if;
  select * into p from profiles where id = p_user for update;
  if p.status = 'blocked' then
    raise exception 'USER_BLOCKED';
  end if;
  select * into pl from plans where id = p.plan_id;
  select * into t from tools where id = p_tool;

  gen_mode := case
    when p.role = 'admin' then 'admin'
    when acc.status = 'trial' then 'trial'
    when p_tool = any(coalesce(pl.tools, '{}')) then 'plan'
    else 'tool' end;

  -- Gerações grátis e de admin não gastam crédito. Planos BYOK usam a chave do cliente.
  if gen_mode in ('plan', 'tool') and not coalesce(pl.byok, false) then
    cost := coalesce(p_cost, t.credit_cost);
    if p.credits < cost then
      raise exception 'NO_CREDITS';
    end if;
    update profiles set credits = credits - cost where id = p_user;
    insert into credit_ledger (user_id, delta, reason, ref) values (p_user, -cost, 'Geração: ' || t.name, p_tool);
  end if;

  insert into generations (user_id, tool_id, title, kind, mode, credits_spent)
  values (p_user, p_tool, p_title, p_kind, gen_mode, cost)
  returning * into g;
  return g;
end;
$$;
revoke execute on function public.start_generation(uuid, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.start_generation(uuid, text, text, text, integer) to service_role;

-- Renovação mensal: completa o saldo até o limite do plano (não acumula sem fim).
-- Quem tem mais que o limite (ex.: comprou pacote avulso) não perde nada.
create or replace function public.renew_plan_credits(p_user uuid, p_plan text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  pl plans;
  p profiles;
  added integer;
begin
  select * into pl from plans where id = p_plan;
  if pl.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  select * into p from profiles where id = p_user for update;
  added := greatest(0, pl.monthly_credits - p.credits);
  update profiles set plan_id = p_plan, credits = credits + added where id = p_user;
  if added > 0 then
    insert into credit_ledger (user_id, delta, reason, ref) values (p_user, added, 'Renovação ' || pl.name, p_plan);
  end if;
  return added;
end;
$$;
revoke execute on function public.renew_plan_credits(uuid, text) from public, anon, authenticated;
grant execute on function public.renew_plan_credits(uuid, text) to service_role;

-- ========== supabase/migrations/0009_funil_ferramentas.sql ==========
-- Funil por ferramenta (23/10/2026): cada anúncio vende uma ferramenta, as outras viram upsell.
-- A compra da ferramenta libera o acesso E um pacote de créditos dela (sem isso o cliente
-- comprava e não conseguia gerar). Tudo editável no admin: Ferramentas, Planos e Pagamentos.

-- Ferramenta avulsa: créditos inclusos, cobrança mensal ou única e texto de venda do cadeado
alter table public.tools
  add column included_credits integer not null default 0 check (included_credits >= 0),
  add column recurring boolean not null default true,
  add column pitch text not null default '';

-- Escada de preços: ferramenta de entrada R$ 27/mês com 100 créditos (Vídeos R$ 47 com 200,
-- que dão 3 vídeos). Só troca os preços de fábrica, para não apagar o que o admin já mudou.
update public.tools set
  price_cents = case when id = 'videos' then 4700 else 2700 end
where price_cents is null or price_cents in (9700, 4700);
update public.tools set included_credits = case when id = 'videos' then 200 else 100 end
where included_credits = 0;
update public.tools set pitch = case id
  when 'criativos' then 'Crie anúncios que param o scroll em segundos, a partir de modelos que já vendem.'
  when 'carrosseis' then 'Carrosséis prontos para o Instagram: roteiro, design e legenda feitos pela IA.'
  when 'videos' then 'Vídeos com IA estrelados pelo seu influencer, prontos para Reels, TikTok e anúncios.'
  when 'thumbnails' then 'Capas no padrão das thumbnails que mais viralizam no seu nicho.'
  when 'paginas' then 'Página de vendas completa em minutos, editável e publicada com um link.'
  when 'copies' then 'Copies de vendas, anúncios e e-mails no estilo dos maiores copywriters.'
  when 'influencer' then 'Um influencer virtual consistente, que posa com o seu produto em qualquer cenário.'
  when 'fotos' then 'Fotos profissionais suas em dezenas de estilos, sem estúdio e sem fotógrafo.'
  when 'slides' then 'Apresentações bonitas a partir de um tema, com exportação em PDF.'
  else pitch end
where pitch = '';

-- Pacotes de créditos (recarga). O cliente vê o link de compra no app; a venda chega pelo
-- webhook como um produto "Pacote de créditos" cadastrado em Pagamentos.
create table public.credit_packs (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  credits       integer not null check (credits > 0),
  price_cents   integer not null default 0,
  checkout_url  text,
  highlight     boolean not null default false,
  active        boolean not null default true,
  sort          integer not null default 0
);
alter table public.credit_packs enable row level security;
create policy "credit_packs read" on public.credit_packs for select using (active or is_admin());
create policy "credit_packs admin" on public.credit_packs for all using (is_admin()) with check (is_admin());

-- Mais caros por crédito que os planos (Premium: R$ 0,238), para o plano continuar sendo a melhor compra
insert into public.credit_packs (name, credits, price_cents, highlight, sort) values
  ('Recarga P', 100, 2900, false, 1),
  ('Recarga M', 300, 7900, true, 2),
  ('Recarga G', 1000, 24700, false, 3);

-- Código da transação na plataforma: a mesma venda notificada duas vezes não libera em dobro
alter table public.payment_events add column transaction text;
create index payment_events_transaction on public.payment_events (provider, transaction) where transaction is not null;

-- Limite mensal de créditos do cliente: o do plano + o de cada ferramenta comprada avulsa
create or replace function public.credit_limit(p_user uuid)
returns integer language sql stable security definer set search_path = public as $$
  select
    coalesce((select case when pl.byok then 0 else pl.monthly_credits end
              from profiles p join plans pl on pl.id = p.plan_id where p.id = p_user), 0)
    + coalesce((select sum(t.included_credits)::integer
                from user_tools u join tools t on t.id = u.tool_id
                where u.user_id = p_user and u.source = 'purchase'), 0);
$$;

-- Renovação do plano: agora completa até o limite total (plano + ferramentas avulsas)
create or replace function public.renew_plan_credits(p_user uuid, p_plan text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  pl plans;
  p profiles;
  added integer;
begin
  select * into pl from plans where id = p_plan;
  if pl.id is null then raise exception 'PLAN_NOT_FOUND'; end if;
  update profiles set plan_id = p_plan where id = p_user;
  select * into p from profiles where id = p_user for update;
  added := greatest(0, credit_limit(p_user) - p.credits);
  update profiles set credits = credits + added where id = p_user;
  if added > 0 then
    insert into credit_ledger (user_id, delta, reason, ref) values (p_user, added, 'Renovação ' || pl.name, p_plan);
  end if;
  return added;
end;
$$;

-- Compra (p_renew = false) ou renovação (true) de ferramenta avulsa.
-- Compra: libera e soma os créditos inclusos. Renovação: completa o saldo até o limite.
create or replace function public.grant_tool_purchase(p_user uuid, p_tool text, p_renew boolean default false)
returns integer language plpgsql security definer set search_path = public as $$
declare
  t tools;
  p profiles;
  added integer;
begin
  select * into t from tools where id = p_tool;
  if t.id is null then raise exception 'TOOL_NOT_FOUND'; end if;
  insert into user_tools (user_id, tool_id, source) values (p_user, p_tool, 'purchase')
  on conflict (user_id, tool_id) do update set source = 'purchase';
  select * into p from profiles where id = p_user for update;
  added := case when p_renew then greatest(0, credit_limit(p_user) - p.credits) else t.included_credits end;
  if added > 0 then
    update profiles set credits = credits + added where id = p_user;
    insert into credit_ledger (user_id, delta, reason, ref)
    values (p_user, added, case when p_renew then 'Renovação ' else 'Compra: ' end || t.name, p_tool);
  end if;
  return added;
end;
$$;

revoke execute on function public.credit_limit(uuid) from public, anon, authenticated;
revoke execute on function public.grant_tool_purchase(uuid, text, boolean) from public, anon, authenticated;
revoke execute on function public.renew_plan_credits(uuid, text) from public, anon, authenticated;
grant execute on function public.credit_limit(uuid) to service_role;
grant execute on function public.grant_tool_purchase(uuid, text, boolean) to service_role;
grant execute on function public.renew_plan_credits(uuid, text) to service_role;

-- ========== supabase/migrations/0010_landing.sql ==========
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

-- ========== supabase/migrations/0011_credito_por_uso.sql ==========
-- Créditos simples (25/10/2026, definido com o dono): cada uso de IA custa 1 crédito, cada ferramenta
-- é vendida sozinha por R$ 29 com os créditos que o admin definir, e o plano Free vira "Teste"
-- (cada ferramenta tem o próprio teste grátis em tools.free_trials). Tudo editável no admin.

-- Custo das ações extras com IA dentro da ferramenta (antes fixo no código):
-- edição/seção de página com IA, legenda IA e imagem dentro de carrossel ou slide
alter table public.tools add column extra_credit_cost integer not null default 1 check (extra_credit_cost >= 0);

-- 1 crédito por uso em todas as ferramentas; R$ 29 cada; 20 créditos inclusos na compra.
-- Só troca o que ainda está no padrão de fábrica (0008/0009), para não apagar ajustes do admin.
update public.tools set credit_cost = 1
where (id, credit_cost) in (('criativos', 5), ('thumbnails', 5), ('fotos', 5), ('influencer', 5), ('copies', 2),
  ('paginas', 8), ('carrosseis', 2), ('slides', 3), ('videos', 60));
update public.tools set price_cents = 2900 where price_cents in (2700, 4700);
update public.tools set included_credits = 20 where included_credits in (100, 200);

-- Com 1 crédito por uso, os pacotes e planos foram divididos por 5 para manter a conta
-- (antes, uma imagem custava 5 créditos)
update public.plans set name = 'Teste',
  description = 'Modo teste: experimente cada ferramenta com as gerações grátis dela'
where id = 'free';
update public.plans set initial_credits = 30, monthly_credits = 30,
  description = '30 créditos por mês para usar em todas as ferramentas (1 crédito por uso de IA)'
where id = 'basico' and monthly_credits = 150;
update public.plans set initial_credits = 100, monthly_credits = 100,
  description = '100 créditos por mês em todas as ferramentas (1 crédito por uso de IA)'
where id = 'premium' and monthly_credits = 500;
update public.credit_packs set credits = case credits when 100 then 20 when 300 then 60 when 1000 then 200 end
where (credits, price_cents) in ((100, 2900), (300, 7900), (1000, 24700));

-- ========== supabase/migrations/0012_marca_lanca.sql ==========
-- Nome da plataforma: Hub IA -> Lança (26/10/2026). Ícone novo (raio) em public/favicon.svg.
-- Só troca se o nome ainda for o de fábrica, para não apagar um nome definido em Administração > Marca.
alter table public.branding alter column app_name set default 'Lança';
update public.branding set app_name = 'Lança', updated_at = now() where app_name = 'Hub IA';

-- ========== supabase/migrations/0013_preparar_venda.sql ==========
-- F0 — Preparar para vender (plano "Lança + Low Ticket OS", seção 9)
-- 1) Vídeo passa a custar 8 créditos (≈ R$ 4,40 por clipe; com 1 crédito a margem era de -217% a -280%).
-- 2) O bucket `generations` deixa de ser público: o app mostra os arquivos por links assinados.
--    O banco continua guardando o link na forma pública; o navegador troca por um link assinado
--    (src/lib/backend/signedStorage.ts) e as Edge Functions baixam com a chave de serviço.
-- 3) Imagens de páginas vão para o bucket público `page-assets`, porque a página publicada abre sem login.

-- 1) Só troca se ainda estiver no padrão de fábrica da 0011 (1 crédito), para não apagar ajuste do admin
update public.tools set credit_cost = 8 where id = 'videos' and credit_cost = 1;

-- 2) Bucket privado
update storage.buckets set public = false where id = 'generations';

-- O admin vê (e assina) os arquivos de todos os clientes, como já vê as gerações
create policy "generations files admin read" on storage.objects for select
  using (bucket_id = 'generations' and is_admin());

-- Influencers prontos: o cliente que usa um influencer público (ou a cópia dele) lê as fotos que estão nele
create policy "generations files influencer read" on storage.objects for select
  using (
    bucket_id = 'generations'
    and (storage.foldername(name))[2] = 'influencer'
    and exists (
      select 1 from public.influencers i
      where (i.public or i.user_id = auth.uid())
        and position(storage.objects.name in i.photos::text || ' ' || array_to_string(i.refs, ' ') || ' ' || coalesce(i.cover_url, '')) > 0
    )
  );

-- 3) Bucket público das imagens de página; cada cliente grava só na própria pasta
insert into storage.buckets (id, name, public) values ('page-assets', 'page-assets', true) on conflict do nothing;
create policy "page assets own" on storage.objects for all
  using (bucket_id = 'page-assets' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'page-assets' and (storage.foldername(name))[1] = auth.uid()::text);

-- ========== supabase/migrations/0014_marca_v2.sql ==========
-- Fase D — identidade nova do Lança (plano "Lança + Low Ticket OS", seção 12.2, aprovada em 08/11/2026):
-- destaque laranja de sinal #FF4D1A (um só; o "accent" acompanha o principal, sem gradiente),
-- títulos em Cabinet Grotesk (hospedada no app) e frase nova.
-- Continua white label: só troca o que ainda está no padrão de fábrica, para não apagar a marca do admin.
alter table public.branding alter column primary_color set default '#ff4d1a';
alter table public.branding alter column accent_color set default '#ff4d1a';
alter table public.branding alter column font_display set default 'Cabinet Grotesk';
alter table public.branding alter column tagline set default 'Ofertas low ticket do radar à decisão de escalar';

update public.branding set primary_color = '#ff4d1a', updated_at = now() where lower(primary_color) = '#3b5bfd';
update public.branding set accent_color = '#ff4d1a', updated_at = now() where lower(accent_color) = '#7c3aed';
update public.branding set font_display = 'Cabinet Grotesk', updated_at = now() where font_display = 'Sora';
update public.branding set tagline = 'Ofertas low ticket do radar à decisão de escalar', updated_at = now()
where tagline = 'Seu hub de geração com IA';

-- ========== supabase/migrations/0015_radar.sql ==========
-- F1 — Radar de ofertas (plano "Lança + Low Ticket OS", seções 6, 7 e 14.6)
-- O admin sobe o CSV da mineração (feita fora do app, 2x por semana) e o app mostra o que subiu.
-- Nenhum número derivado fica salvo: as variações saem da view radar_offers na hora da consulta.
-- O radar inteiro é do plano de topo (plans.radar); os outros planos só veem a data da última atualização.

-- Plano de topo -------------------------------------------------------------------------------
alter table public.plans add column radar boolean not null default false;

insert into public.plans (id, name, description, price_cents, byok, initial_credits, monthly_credits, tools, highlight, active, sort, radar)
select 'pro', 'Pro', '300 créditos por mês, as 9 ferramentas e o radar de ofertas inteiro, atualizado 2x por semana',
  19700, false, 300, 300, tools, false, true, 3, true
from public.plans where id = 'premium'
on conflict (id) do nothing;

-- Quem vê o radar: admin ou cliente ativo num plano com radar
create or replace function public.has_radar()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles p left join plans pl on pl.id = p.plan_id
    where p.id = auth.uid() and (p.role = 'admin' or (coalesce(pl.radar, false) and p.status = 'active'))
  );
$$;
revoke all on function public.has_radar() from public;
grant execute on function public.has_radar() to authenticated;

-- Mineração -----------------------------------------------------------------------------------
create table public.mining_runs (
  id          uuid primary key default gen_random_uuid(),
  file_name   text not null,
  notes       text not null default '',
  rows_count  integer not null default 0,
  min_date    date,
  max_date    date,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.mining_snapshots (
  id               bigint generated always as identity primary key,
  run_id           uuid references public.mining_runs(id) on delete set null,
  data             date not null,
  oferta           text not null check (length(oferta) between 1 and 200),
  anunciante       text not null check (length(anunciante) between 1 and 200),
  page_id          text not null check (page_id ~ '^[0-9]{1,30}$'),
  -- A chave da oferta é o page_id mais o nome: a mesma chave em datas diferentes forma uma linha do gráfico
  offer_key        text generated always as (page_id || ':' || lower(btrim(oferta))) stored,
  nicho            text not null default '',
  anuncios_ativos  integer not null check (anuncios_ativos >= 0),
  familias_vivas   integer check (familias_vivas >= 0),
  variantes_14d    integer check (variantes_14d >= 0),
  idade_dias       integer check (idade_dias >= 0),
  preco            numeric(10, 2) check (preco >= 0),
  link_ad_library  text not null check (link_ad_library like 'https://www.facebook.com/ads/library/%'),
  created_at       timestamptz not null default now(),
  -- Subir de novo a mesma data e oferta substitui a linha (upsert), sem duplicar
  unique (data, offer_key)
);
create index mining_snapshots_key_date on public.mining_snapshots (offer_key, data desc);
create index mining_snapshots_date on public.mining_snapshots (data);

alter table public.mining_runs enable row level security;
alter table public.mining_snapshots enable row level security;

create policy "mining runs admin" on public.mining_runs for all using (is_admin()) with check (is_admin());
create policy "mining snapshots read by plan" on public.mining_snapshots for select using (has_radar());
create policy "mining snapshots admin write" on public.mining_snapshots for insert with check (is_admin());
create policy "mining snapshots admin update" on public.mining_snapshots for update using (is_admin()) with check (is_admin());
create policy "mining snapshots admin delete" on public.mining_snapshots for delete using (is_admin());

-- Uma linha por oferta com a leitura mais recente e a variação desde a leitura anterior.
-- security_invoker: a view respeita o RLS de quem consulta (sem plano com radar, volta vazia).
create view public.radar_offers with (security_invoker = true) as
with last_run as (select max(data) as d from public.mining_snapshots),
prev_run as (select max(data) as d from public.mining_snapshots where data < (select d from last_run)),
s as (
  select ms.*,
    row_number() over (partition by offer_key order by data desc) as rn,
    min(data) over (partition by offer_key) as first_seen,
    max(data) over (partition by offer_key) as last_seen
  from public.mining_snapshots ms
)
select
  cur.offer_key, cur.oferta, cur.anunciante, cur.page_id, cur.nicho, cur.link_ad_library,
  cur.data as ultima_data, cur.anuncios_ativos, cur.familias_vivas, cur.variantes_14d, cur.idade_dias, cur.preco,
  prev.data as anterior_data,
  prev.anuncios_ativos as anterior_ativos,
  cur.anuncios_ativos - prev.anuncios_ativos as variacao,
  case when prev.anuncios_ativos > 0
    then round(100.0 * (cur.anuncios_ativos - prev.anuncios_ativos) / prev.anuncios_ativos, 1) end as variacao_pct,
  cur.first_seen as primeira_data,
  (cur.first_seen = (select d from last_run) and (select d from prev_run) is not null) as nova,
  (cur.last_seen < (select d from last_run)) as sumiu
from s cur
left join s prev on prev.offer_key = cur.offer_key and prev.rn = 2
where cur.rn = 1;

grant select on public.radar_offers to authenticated;

-- Data da última atualização: todo cliente logado vê (é o que aparece no radar desfocado)
create or replace function public.radar_status()
returns table (last_date date, last_upload timestamptz, offers integer)
language sql stable security definer set search_path = public as $$
  select (select max(data) from mining_snapshots),
         (select max(created_at) from mining_runs),
         (select count(distinct offer_key)::int from mining_snapshots where data = (select max(data) from mining_snapshots));
$$;
revoke all on function public.radar_status() from public;
grant execute on function public.radar_status() to authenticated;

-- ========== supabase/migrations/0016_ofertas.sql ==========
-- F2 — A oferta no centro (plano "Lança + Low Ticket OS", seções 4, 5, 7 e 9)
-- Cada oferta do cliente é um projeto que avança por fases. Ao passar de uma fase para outra, o app pede o
-- checklist do portão (G1 a G5) e registra o que foi marcado. O app recomenda; quem decide é o cliente.
-- Nada é apagado: oferta que sai de cena é arquivada (archived_at), e o histórico de fases fica.

create table public.offers (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  nome         text not null check (length(btrim(nome)) between 1 and 120),
  fase         text not null default 'analise'
               check (fase in ('analise', 'modelagem', 'criacao', 'pre_lancamento', 'em_teste', 'decisao', 'encerrada')),
  origem       text not null default 'zero' check (origem in ('radar', 'zero')),
  -- Retrato da linha do radar no momento do "usar como base" (não muda quando o radar atualiza)
  radar_ref    jsonb,
  dna          jsonb not null default '{}'::jsonb,   -- ficha da oferta (formato do offer-dna.md do OS)
  economics    jsonb not null default '{}'::jsonb,   -- preço, bump, CPA máximo, orçamento
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index offers_user on public.offers (user_id, updated_at desc);

create table public.offer_events (
  id         bigint generated always as identity primary key,
  offer_id   uuid not null references public.offers(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  de         text,
  para       text not null,
  portao     text check (portao in ('G1', 'G2', 'G3', 'G4', 'G5')),
  checklist  jsonb not null default '[]'::jsonb,  -- [{ "id": "...", "label": "...", "ok": true }]
  nota       text not null default '' check (length(nota) <= 2000),
  created_at timestamptz not null default now()
);
create index offer_events_offer on public.offer_events (offer_id, created_at);

alter table public.offers enable row level security;
alter table public.offer_events enable row level security;

create policy "offers own" on public.offers for select using (user_id = auth.uid() or is_admin());
create policy "offers insert own" on public.offers for insert with check (user_id = auth.uid());
create policy "offers update own" on public.offers for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "offer events read" on public.offer_events for select using (user_id = auth.uid() or is_admin());

-- O cliente edita nome, DNA, economia e arquivamento. A fase só muda pela função move_offer_phase
-- (que grava o histórico junto); o histórico não é gravado direto pelo navegador.
revoke insert, update, delete on public.offers from authenticated, anon;
grant select on public.offers to authenticated;
grant insert (nome, origem, radar_ref, dna, economics, user_id) on public.offers to authenticated;
grant update (nome, dna, economics, archived_at, updated_at) on public.offers to authenticated;
revoke insert, update, delete on public.offer_events from authenticated, anon;
grant select on public.offer_events to authenticated;

-- Fase inicial: a partir do radar começa na análise (G1 depois); do zero, na modelagem
create or replace function public.offer_initial_phase()
returns trigger language plpgsql as $$
begin
  new.fase := case when new.origem = 'radar' then 'analise' else 'modelagem' end;
  return new;
end;
$$;
create trigger offers_initial_phase before insert on public.offers for each row execute function public.offer_initial_phase();

-- Muda a fase e grava o evento numa operação só. Só o dono move a própria oferta.
create or replace function public.move_offer_phase(p_offer uuid, p_to text, p_gate text, p_checklist jsonb, p_note text)
returns public.offers language plpgsql security definer set search_path = public as $$
declare
  o public.offers;
begin
  select * into o from offers where id = p_offer for update;
  if o.id is null or o.user_id <> auth.uid() then raise exception 'OFFER_NOT_FOUND'; end if;
  if o.archived_at is not null then raise exception 'OFFER_ARCHIVED'; end if;
  if p_to not in ('analise', 'modelagem', 'criacao', 'pre_lancamento', 'em_teste', 'decisao', 'encerrada') then
    raise exception 'BAD_PHASE';
  end if;
  if p_to = o.fase then raise exception 'SAME_PHASE'; end if;
  insert into offer_events (offer_id, user_id, de, para, portao, checklist, nota)
  values (o.id, o.user_id, o.fase, p_to, nullif(p_gate, ''), coalesce(p_checklist, '[]'::jsonb), left(coalesce(p_note, ''), 2000));
  update offers set fase = p_to, updated_at = now() where id = o.id returning * into o;
  return o;
end;
$$;
revoke all on function public.move_offer_phase(uuid, text, text, jsonb, text) from public;
grant execute on function public.move_offer_phase(uuid, text, text, jsonb, text) to authenticated;

-- Cada geração pode ficar ligada a uma oferta (as ferramentas passam a mandar o offer_id na F3)
alter table public.generations add column offer_id uuid references public.offers(id) on delete set null;
create index generations_offer on public.generations (offer_id) where offer_id is not null;

-- ========== supabase/migrations/0017_conhecimento.sql ==========
-- F3 — Contexto nas 9 ferramentas (plano "Lança + Low Ticket OS", seções 4, 7 e 9)
-- Quando uma ferramenta é usada de dentro de uma oferta, o servidor monta o prompt com o DNA dela, os padrões
-- aprendidos e a base de conhecimento do OS; a geração fica com offer_id e cada criativo declara a hipótese dele.

-- Ações de IA do método (análise, modelagem, consultor) moram em tools para usar start_generation (cobrança e
-- estorno), mas não são ferramentas: o app só lista kind = 'tool'.
alter table public.tools add column kind text not null default 'tool' check (kind in ('tool', 'action'));

-- Base de conhecimento: os textos das skills do OS usados nos prompts, editáveis pelo admin sem mexer no código.
-- Só o servidor lê (chave de serviço); o cliente nunca vê os prompts.
create table public.knowledge_docs (
  key        text primary key check (key ~ '^[a-z0-9-]{2,60}$'),
  titulo     text not null,
  conteudo   text not null default '' check (length(conteudo) <= 20000),
  ativo      boolean not null default true,
  sort       integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.knowledge_docs enable row level security;
create policy "knowledge admin" on public.knowledge_docs for all using (is_admin()) with check (is_admin());

insert into public.knowledge_docs (key, titulo, conteudo, sort) values
('regras-os', 'Regras do método (valem para tudo)', $md$
- Nunca inventar prova: depoimento, número de vendas, resultado de cliente, avaliação, urgência ou escassez que não exista. O que faltar fica como [INSERIR ...].
- Separar sempre FATOS (o que está no material ou nos números), HIPÓTESES (o que achamos e como testar) e DECISÃO, com a CONFIANÇA em %.
- Etiquetas de evidência em cada afirmação de análise: [VISTO] quando aparece no material, [INFERIDO] quando é dedução, [FALTA DADO] quando não dá para saber.
- Modelar o mecanismo, nunca copiar texto, imagem ou marca de terceiros.
- Sem promessa de faturamento, de cura ou garantida. Cuidado com saúde, renda, antes/depois e corpo (políticas da Meta).
$md$, 1),
('offer-gate', 'Offer Gate (G2)', $md$
Uma oferta própria só passa quando: a promessa é específica (resultado, prazo ou situação); o mecanismo explica por que funciona e é diferente do de referência; o avatar está definido (quem é, onde está, o que já tentou); nenhuma alegação vem sem prova; não há risco de compliance.
$md$, 2),
('low-ticket', 'Low ticket no Meta Ads', $md$
Oferta de entrada barata (R$ 10 a R$ 47), decisão por impulso, página curta, checkout com order bump e upsell. O lucro vem do ticket médio (bump + upsell), não do produto principal sozinho. O criativo carrega a venda: gancho nos 3 primeiros segundos, uma dor só, uma promessa só.
$md$, 3);

-- Hipótese que cada criativo declara (seção 4): ângulo, nível de consciência, hipótese e "refutada se"
create table public.hypotheses (
  id            uuid primary key default gen_random_uuid(),
  offer_id      uuid not null references public.offers(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  generation_id uuid references public.generations(id) on delete set null,
  angulo        text not null default '' check (length(angulo) <= 300),
  consciencia   text not null default '' check (length(consciencia) <= 40),
  hipotese      text not null check (length(btrim(hipotese)) between 1 and 1000),
  refutada_se   text not null default '' check (length(refutada_se) <= 500),
  status        text not null default 'aberta' check (status in ('aberta', 'confirmada', 'refutada')),
  created_at    timestamptz not null default now()
);
create index hypotheses_offer on public.hypotheses (offer_id, created_at desc);
alter table public.hypotheses enable row level security;
create policy "hypotheses read" on public.hypotheses for select using (user_id = auth.uid() or is_admin());
create policy "hypotheses insert own" on public.hypotheses for insert
  with check (user_id = auth.uid() and exists (select 1 from offers o where o.id = offer_id and o.user_id = auth.uid()));
create policy "hypotheses update own" on public.hypotheses for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update, delete on public.hypotheses from authenticated, anon;
grant insert (offer_id, user_id, angulo, consciencia, hipotese, refutada_se) on public.hypotheses to authenticated;
grant update (status, angulo, hipotese, refutada_se) on public.hypotheses to authenticated;

alter table public.generations add column hypothesis_id uuid references public.hypotheses(id) on delete set null;

-- ========== supabase/migrations/0018_analise.sql ==========
-- F4 — Análise e modelagem (plano, seções 4, 5, 8 e 9)
-- Duas ações de IA de texto, 1 crédito cada, cobradas por start_generation como o Robô de Copy.
-- O resultado fica em generations (tool analise/modelagem, offer_id preenchido), sem tabela nova.

insert into public.tools (id, name, description, credit_cost, free_trials, price_cents, sort, kind, included_credits, recurring, pitch)
values
  ('analise', 'Análise da oferta', 'Desmonta a oferta de referência: mecanismo, avatar, dor, funil e preço', 1, 0, null, 101, 'action', 0, false, ''),
  ('modelagem', 'Modelagem da oferta', 'Monta a oferta própria: promessa, mecanismo, bônus, bump, upsell, preço e ângulos', 1, 0, null, 102, 'action', 0, false, '')
on conflict (id) do nothing;

-- O fluxo da oferta vem do Básico para cima (seção 8); a compra avulsa de uma ferramenta não inclui
update public.plans set tools = array(select distinct unnest(tools || array['analise', 'modelagem']))
where id in ('basico', 'premium', 'pro');

-- ========== supabase/migrations/0019_resultados.sql ==========
-- F5 — Resultados e consultor (plano, seções 4, 5, 7 e 14.8)
-- O cliente sobe os CSVs do Gerenciador de Anúncios e da Utmify; as métricas e a economia são calculadas em código
-- (supabase/functions/_shared/economics.ts, o mesmo arquivo no navegador e no servidor). O consultor (IA) só escreve
-- FATOS / HIPÓTESES / DECISÃO / CONFIANÇA em cima dos números que recebe. Abaixo do mínimo de dados, nem chama a IA.

alter table public.offers add column prelaunch jsonb not null default '{}'::jsonb; -- checklist do G3 em andamento
grant update (prelaunch) on public.offers to authenticated;

create table public.experiments (
  id         uuid primary key default gen_random_uuid(),
  offer_id   uuid not null references public.offers(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  nome       text not null check (length(btrim(nome)) between 1 and 120),
  inicio     date not null default current_date,
  fim        date,
  orcamento  numeric(12, 2) check (orcamento >= 0),
  status     text not null default 'ativo' check (status in ('ativo', 'encerrado')),
  created_at timestamptz not null default now()
);
create index experiments_offer on public.experiments (offer_id, created_at desc);

create table public.experiment_metrics (
  id            bigint generated always as identity primary key,
  experiment_id uuid not null references public.experiments(id) on delete cascade,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  data          date not null,
  fonte         text not null check (fonte in ('gerenciador', 'utmify')),
  anuncio       text not null default '' check (length(anuncio) <= 300),
  gasto         numeric(12, 2) not null default 0 check (gasto >= 0),
  impressoes    integer not null default 0 check (impressoes >= 0),
  cliques       integer not null default 0 check (cliques >= 0),
  checkouts     integer not null default 0 check (checkouts >= 0),
  vendas        integer not null default 0 check (vendas >= 0),
  receita       numeric(12, 2) not null default 0 check (receita >= 0),
  linha         jsonb not null default '{}'::jsonb,  -- a linha bruta do CSV, para conferência
  created_at    timestamptz not null default now(),
  -- Subir o mesmo relatório de novo substitui as linhas, sem somar duas vezes
  unique (experiment_id, fonte, data, anuncio)
);

create table public.decisions (
  id            uuid primary key default gen_random_uuid(),
  offer_id      uuid not null references public.offers(id) on delete cascade,
  experiment_id uuid references public.experiments(id) on delete set null,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  decisao       text not null check (decisao in ('continuar', 'matar', 'escalar', 'coletar_dados')),
  motivo        text not null default '' check (length(motivo) <= 4000),
  acao          text not null default '' check (length(acao) <= 2000),
  confianca     integer not null default 0 check (confianca between 0 and 100),
  por_que_nao   text not null default '' check (length(por_que_nao) <= 2000),
  fatos         jsonb not null default '[]'::jsonb,
  hipoteses     jsonb not null default '[]'::jsonb,
  metricas      jsonb not null default '{}'::jsonb, -- retrato dos números usados na decisão
  origem        text not null default 'cliente' check (origem in ('consultor', 'cliente')),
  generation_id uuid references public.generations(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index decisions_offer on public.decisions (offer_id, created_at desc);

alter table public.experiments enable row level security;
alter table public.experiment_metrics enable row level security;
alter table public.decisions enable row level security;

create policy "experiments own" on public.experiments for select using (user_id = auth.uid() or is_admin());
create policy "experiments insert own" on public.experiments for insert
  with check (user_id = auth.uid() and exists (select 1 from offers o where o.id = offer_id and o.user_id = auth.uid()));
create policy "experiments update own" on public.experiments for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "metrics own" on public.experiment_metrics for select using (user_id = auth.uid() or is_admin());
create policy "metrics insert own" on public.experiment_metrics for insert
  with check (user_id = auth.uid() and exists (select 1 from experiments e where e.id = experiment_id and e.user_id = auth.uid()));
create policy "metrics update own" on public.experiment_metrics for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Decisões do cliente entram pelo navegador; as do consultor, pela Edge Function advise (chave de serviço)
create policy "decisions own" on public.decisions for select using (user_id = auth.uid() or is_admin());
create policy "decisions insert own" on public.decisions for insert
  with check (user_id = auth.uid() and origem = 'cliente' and exists (select 1 from offers o where o.id = offer_id and o.user_id = auth.uid()));

revoke insert, update, delete on public.experiments, public.experiment_metrics, public.decisions from authenticated, anon;
grant insert (offer_id, user_id, nome, inicio, orcamento) on public.experiments to authenticated;
grant update (nome, fim, orcamento, status) on public.experiments to authenticated;
grant insert (experiment_id, user_id, data, fonte, anuncio, gasto, impressoes, cliques, checkouts, vendas, receita, linha) on public.experiment_metrics to authenticated;
grant update (gasto, impressoes, cliques, checkouts, vendas, receita, linha) on public.experiment_metrics to authenticated;
grant insert (offer_id, experiment_id, user_id, decisao, motivo, acao, confianca, por_que_nao, origem) on public.decisions to authenticated;

-- Consultor: ação de IA de texto, 1 crédito, do Premium para cima (seção 8)
insert into public.tools (id, name, description, credit_cost, free_trials, price_cents, sort, kind, included_credits, recurring, pitch)
values ('consultor', 'Consultor', 'Continuar, matar ou escalar, com motivo, ação, confiança e "por que NÃO escalar?"', 1, 0, null, 103, 'action', 0, false, '')
on conflict (id) do nothing;
update public.plans set tools = array(select distinct unnest(tools || array['consultor'])) where id in ('premium', 'pro');

-- ========== supabase/migrations/0020_aprendizado.sql ==========
-- F6 — Aprendizado (plano, seções 4, 5, 7 e 9)
-- Pós-mortem obrigatório da oferta encerrada (G5); as lições viram padrões (vitória ou fracasso), que voltam aos
-- prompts das ferramentas e das ações de IA. user_id nulo = padrão global, escrito pelo admin para todos.

create table public.postmortems (
  id            uuid primary key default gen_random_uuid(),
  offer_id      uuid not null references public.offers(id) on delete cascade,
  experiment_id uuid references public.experiments(id) on delete set null,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  resumo        text not null default '' check (length(resumo) <= 4000),
  funcionou     text not null default '' check (length(funcionou) <= 4000),
  falhou        text not null default '' check (length(falhou) <= 4000),
  licoes        text not null default '' check (length(licoes) <= 4000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (offer_id)
);

create table public.patterns (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles(id) on delete cascade,
  tipo       text not null check (tipo in ('vitoria', 'fracasso')),
  texto      text not null check (length(btrim(texto)) between 3 and 600),
  origem     text not null default '' check (length(origem) <= 200),
  offer_id   uuid references public.offers(id) on delete set null,
  ativo      boolean not null default true,
  created_at timestamptz not null default now()
);
create index patterns_user on public.patterns (user_id, created_at desc);

alter table public.postmortems enable row level security;
alter table public.patterns enable row level security;

create policy "postmortems own" on public.postmortems for select using (user_id = auth.uid() or is_admin());
create policy "postmortems insert own" on public.postmortems for insert
  with check (user_id = auth.uid() and exists (select 1 from offers o where o.id = offer_id and o.user_id = auth.uid()));
create policy "postmortems update own" on public.postmortems for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "patterns read" on public.patterns for select using (user_id = auth.uid() or user_id is null or is_admin());
create policy "patterns insert" on public.patterns for insert
  with check ((user_id = auth.uid()) or (user_id is null and is_admin()));
create policy "patterns update" on public.patterns for update
  using (user_id = auth.uid() or (user_id is null and is_admin())) with check (user_id = auth.uid() or (user_id is null and is_admin()));

revoke insert, update, delete on public.postmortems, public.patterns from authenticated, anon;
grant insert (offer_id, experiment_id, user_id, resumo, funcionou, falhou, licoes) on public.postmortems to authenticated;
grant update (resumo, funcionou, falhou, licoes, updated_at) on public.postmortems to authenticated;
grant insert (user_id, tipo, texto, origem, offer_id) on public.patterns to authenticated;
grant update (texto, tipo, ativo) on public.patterns to authenticated;

-- ========== supabase/migrations/0021_stripe_lgpd.sql ==========
-- F7 — Lançar (plano "Lança + Low Ticket OS", seções 8, 9 e 10)
-- 1) Stripe: o cliente do Stripe fica no perfil (portal para trocar cartão ou cancelar) e um produto pode valer
--    por N meses pagos de uma vez (plano anual no Pix: o Pix da Stripe no Brasil não é recorrente).
-- 2) Plano pré-pago: uma função diária repõe os créditos a cada 30 dias e volta para o Teste quando vence.
-- 3) LGPD: consentimento específico antes de enviar fotos de rosto (Fotos Pro e Influencer IA).

alter table public.payment_products add column months integer check (months between 1 and 36);
comment on column public.payment_products.months is 'Pagamento único que vale por N meses (ex.: anual no Pix = 12). Vazio = assinatura mensal.';

alter table public.profiles
  add column stripe_customer_id text,
  add column plan_paid_until timestamptz,
  add column prepaid_renewed_at timestamptz,
  add column face_consent_at timestamptz;

-- O cliente não mexe no próprio cliente do Stripe nem na validade do plano pago (só o servidor e o admin)
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role;
    new.status := old.status;
    new.plan_id := old.plan_id;
    new.credits := old.credits;
    new.email := old.email;
    new.stripe_customer_id := old.stripe_customer_id;
    new.plan_paid_until := old.plan_paid_until;
    new.prepaid_renewed_at := old.prepaid_renewed_at;
  end if;
  return new;
end;
$$;

-- Liga um plano pago de uma vez por N meses (chamado pelo webhook depois de admin_set_plan)
create or replace function public.grant_prepaid_plan(p_user uuid, p_months integer)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare
  until timestamptz;
begin
  update profiles
     set plan_paid_until = greatest(coalesce(plan_paid_until, now()), now()) + make_interval(months => p_months),
         prepaid_renewed_at = now()
   where id = p_user
  returning plan_paid_until into until;
  return until;
end;
$$;
revoke execute on function public.grant_prepaid_plan(uuid, integer) from public, anon, authenticated;
grant execute on function public.grant_prepaid_plan(uuid, integer) to service_role;

-- Rodar uma vez por dia (pg_cron, ver docs): repõe os créditos de quem pagou adiantado e encerra o que venceu
create or replace function public.renew_prepaid_plans()
returns table (renewed integer, expired integer) language plpgsql security definer set search_path = public as $$
declare
  r record;
  n_renew integer := 0;
  n_exp integer := 0;
begin
  for r in select id, plan_id from profiles
           where plan_paid_until is not null and plan_paid_until > now()
             and coalesce(prepaid_renewed_at, '-infinity') <= now() - interval '30 days'
  loop
    perform renew_plan_credits(r.id, r.plan_id);
    update profiles set prepaid_renewed_at = now() where id = r.id;
    n_renew := n_renew + 1;
  end loop;
  update profiles set plan_id = 'free', plan_paid_until = null, prepaid_renewed_at = null
   where plan_paid_until is not null and plan_paid_until <= now() and role <> 'admin';
  get diagnostics n_exp = row_count;
  return query select n_renew, n_exp;
end;
$$;
revoke execute on function public.renew_prepaid_plans() from public, anon, authenticated;
grant execute on function public.renew_prepaid_plans() to service_role;

-- ========== supabase/migrations/0022_editor.sql ==========
-- Editor de Vídeo (09/11/2026): a 10ª ferramenta, um editor no estilo CapCut para os criativos.
-- Roda inteiro no navegador (corta, junta, textos, música, exporta MP4/WebM): não chama IA nem servidor, então não
-- custa crédito (credit_cost 0) e não passa por start_generation.
insert into public.tools (id, name, description, credit_cost, extra_credit_cost, free_trials, price_cents, sort, included_credits, recurring, pitch)
values (
  'editor', 'Editor de Vídeo', 'Corte, textos e música nos seus criativos', 0, 0, 0, null, 10, 0, true,
  'Edite seus criativos em vídeo no navegador: corte, junte, coloque textos e música e exporte pronto para anunciar.'
)
on conflict (id) do nothing;

-- Entra em todos os planos pagos que já têm as ferramentas; o plano Teste fica de fora
update public.plans
set tools = array_append(tools, 'editor')
where id <> 'free' and 'criativos' = any(tools) and not ('editor' = any(tools));

-- ========== supabase/migrations/0023_marca_apple.sql ==========
-- Interface no padrão Apple (pedido do Giovanni em 10/11/2026): o destaque de fábrica passa a ser o azul
-- de ação #0071E3 e os títulos usam a fonte do sistema (San Francisco nos aparelhos Apple; "Inter" nos outros).
-- Continua white label: só troca o que ainda está no padrão de fábrica, para não apagar a marca do admin.
alter table public.branding alter column primary_color set default '#0071e3';
alter table public.branding alter column accent_color set default '#0071e3';
alter table public.branding alter column font_display set default 'Inter';

update public.branding set primary_color = '#0071e3', updated_at = now() where lower(primary_color) = '#ff4d1a';
update public.branding set accent_color = '#0071e3', updated_at = now() where lower(accent_color) = '#ff4d1a';
update public.branding set font_display = 'Inter', updated_at = now() where font_display = 'Cabinet Grotesk';

-- ========== supabase/migrations/0024_radar_no_premium.sql ==========
-- Estudo de caso de 11/11/2026 (decisão do Giovanni): o motivo nº 1 de compra é escolher a oferta certa, e isso é
-- o radar. O plano principal (Premium) passa a ter o radar inteiro; o Pro continua com radar e vende volume.
-- Só muda o que ainda está no padrão de fábrica: se o admin já mexeu no plano, nada é tocado.
update public.plans
set radar = true
where id = 'premium' and radar = false;

update public.plans
set description = '100 créditos por mês, as ferramentas e o radar de ofertas inteiro, atualizado 2x por semana'
where id = 'premium' and description = '100 créditos por mês em todas as ferramentas (1 crédito por uso de IA)';

update public.plans
set description = '300 créditos por mês para mais volume e variações, as ferramentas e o radar de ofertas inteiro'
where id = 'pro' and description = '300 créditos por mês, as 9 ferramentas e o radar de ofertas inteiro, atualizado 2x por semana';

-- ========== supabase/migrations/0025_radar_no_basico.sql ==========
-- Decisão do Giovanni (11/11/2026): o radar inteiro também no Básico. O estudo de caso diz que o plano de entrada
-- precisa completar o ciclo (achar a oferta → gerar → subir); sem o radar, ele vira "isca". Os planos pagos
-- passam a se diferenciar por volume de créditos. Só muda o que ainda está no padrão de fábrica.
update public.plans
set radar = true
where id = 'basico' and radar = false;

update public.plans
set description = '30 créditos por mês, as ferramentas e o radar de ofertas inteiro, atualizado 2x por semana'
where id = 'basico' and description = '30 créditos por mês para usar em todas as ferramentas (1 crédito por uso de IA)';

-- ========== supabase/migrations/0026_lanca_radar.sql ==========
-- Entrada "Lança Radar" (briefing de 12/11/2026, decisão do Giovanni). Preços padrão em
-- supabase/functions/_shared/pricing.ts.
--   radar: R$ 47/mês ou R$ 397/ano, radar + Portões + decisão com CSV + 1 uso grátis de cada ferramenta.
--          Depois do uso grátis a ferramenta fica com cadeado; créditos avulsos (downsell) também liberam o uso.
--   pro:   R$ 197/mês, 300 créditos, ferramentas sem cadeado e consultor.
-- Básico e Premium viram legado: saem da venda, quem assina continua com o plano.

alter table public.plans
  add column annual_price_cents integer,
  add column credits_unlock boolean not null default false;
comment on column public.plans.annual_price_cents is 'Preço do plano anual (pagamento único), para mostrar; vazio = sem anual.';
comment on column public.plans.credits_unlock is 'Depois do uso grátis, a ferramenta fora do plano funciona com créditos avulsos (Lança Radar).';

insert into public.plans (id, name, description, price_cents, annual_price_cents, byok, initial_credits, monthly_credits, tools, highlight, active, sort, radar, credits_unlock)
values ('radar', 'Lança Radar',
  'Radar de ofertas atualizado toda segunda e quinta, Método dos Portões e decisão com seus números. Inclui 1 uso de cada ferramenta de IA.',
  4700, 39700, false, 0, 0, '{}', true, true, 1, true, true)
on conflict (id) do nothing;

-- Pro: só troca o que ainda está no padrão de fábrica
update public.plans set name = 'Lança Pro' where id = 'pro' and name = 'Pro';
update public.plans
set description = 'Tudo do Radar, com as 10 ferramentas sem cadeado e 300 créditos por mês. 1 crédito = 1 criativo, 1 copy ou 1 página. Vídeo usa 8.'
where id = 'pro' and description in (
  '300 créditos por mês, as 9 ferramentas e o radar de ofertas inteiro, atualizado 2x por semana',
  '300 créditos por mês para mais volume e variações, as ferramentas e o radar de ofertas inteiro');
update public.plans set highlight = false, sort = 2 where id = 'pro';

-- Legado: fora da venda (landing e tela de planos), assinaturas existentes continuam
update public.plans set active = false, highlight = false where id in ('basico', 'premium');

-- 1 uso grátis em cada ferramenta: Vídeos (limitado a 9:16 e 15 s) e as ações do método também
update public.tools set free_trials = 1 where id in ('videos', 'analise', 'modelagem') and free_trials = 0;

-- Downsell: pacote de 20 créditos por R$ 27
insert into public.credit_packs (name, credits, price_cents, highlight, sort)
select 'Pacote 20 créditos', 20, 2700, false, 0
where not exists (select 1 from public.credit_packs where credits = 20 and price_cents = 2700);

-- Bug em produção: "assinatura mental" (erro de digitação de "mensal") em algum texto do banco
update public.plans set description = replace(description, 'assinatura mental', 'assinatura mensal') where description ilike '%assinatura mental%';
update public.plans set name = replace(name, 'assinatura mental', 'assinatura mensal') where name ilike '%assinatura mental%';
update public.tools set description = replace(description, 'assinatura mental', 'assinatura mensal') where description ilike '%assinatura mental%';
update public.tools set pitch = replace(pitch, 'assinatura mental', 'assinatura mensal') where pitch ilike '%assinatura mental%';
update public.credit_packs set name = replace(name, 'assinatura mental', 'assinatura mensal') where name ilike '%assinatura mental%';
update public.landing_page set content = replace(content::text, 'assinatura mental', 'assinatura mensal')::jsonb where content::text ilike '%assinatura mental%';
update public.landing_page set content = replace(content::text, 'Assinatura mental', 'Assinatura mensal')::jsonb where content::text like '%Assinatura mental%';
update public.plans set description = replace(description, 'Assinatura mental', 'Assinatura mensal') where description like '%Assinatura mental%';

-- Depois do uso grátis, quem tem plano com credits_unlock usa a ferramenta com créditos avulsos
create or replace function public.tool_access(p_user uuid, p_tool text)
returns table (status text, trials_left integer)
language plpgsql stable security definer set search_path = public as $$
declare
  t tools;
  p profiles;
  pl plans;
  used integer;
begin
  select * into t from tools where id = p_tool;
  select * into p from profiles where id = p_user;
  if t.id is null or p.id is null then
    return query select 'disabled'::text, 0; return;
  end if;
  if not t.enabled or t.coming_soon then
    return query select 'disabled'::text, 0; return;
  end if;
  if p.role = 'admin' then
    return query select 'full'::text, 0; return;
  end if;
  select * into pl from plans where id = p.plan_id;
  if p_tool = any(coalesce(pl.tools, '{}')) or exists (select 1 from user_tools where user_id = p_user and tool_id = p_tool) then
    return query select 'full'::text, 0; return;
  end if;
  select count(*) into used from generations where user_id = p_user and tool_id = p_tool and mode = 'trial';
  if used < t.free_trials then
    return query select 'trial'::text, t.free_trials - used; return;
  end if;
  if coalesce(pl.credits_unlock, false) and t.credit_cost > 0 and p.credits >= t.credit_cost then
    return query select 'full'::text, 0; return;
  end if;
  return query select 'locked'::text, 0;
end;
$$;

-- ========== supabase/migrations/0027_cancelar_assinatura.sql ==========
-- Cancelar em 1 clique (briefing de 12/11/2026, §4): o app marca a assinatura do Stripe para terminar no fim do
-- período pago (cancel_at_period_end) e guarda aqui até quando o acesso continua, para mostrar na tela.
alter table public.profiles add column plan_cancel_at timestamptz;
comment on column public.profiles.plan_cancel_at is 'Assinatura cancelada pelo cliente: o acesso continua até esta data.';

create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role;
    new.status := old.status;
    new.plan_id := old.plan_id;
    new.credits := old.credits;
    new.email := old.email;
    new.stripe_customer_id := old.stripe_customer_id;
    new.plan_paid_until := old.plan_paid_until;
    new.prepaid_renewed_at := old.prepaid_renewed_at;
    new.plan_cancel_at := old.plan_cancel_at;
  end if;
  return new;
end;
$$;

-- ========== supabase/migrations/0028_medicao.sql ==========
-- Medição (briefing de 12/11/2026, §5): eventos de produto, origem do cadastro (UTM, fbclid e "Como você conheceu
-- o Lança?") e o registro dos eventos de conversão enviados ao Meta pelo servidor (para não repetir).

-- 1) Eventos de produto. O cliente só grava os próprios eventos e não lê nada; o admin lê tudo.
create table public.events (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users(id) on delete set null,
  name        text not null check (name ~ '^[a-z][a-z0-9_]{1,59}$'),
  props       jsonb not null default '{}'::jsonb check (pg_column_size(props) <= 4000),
  created_at  timestamptz not null default now()
);
create index events_name_created on public.events (name, created_at desc);
create index events_user on public.events (user_id, created_at desc);
alter table public.events enable row level security;
create policy "events insert own" on public.events for insert to authenticated with check (user_id = auth.uid());
create policy "events admin read" on public.events for select using (is_admin());
grant insert (user_id, name, props) on public.events to authenticated;

-- 2) Origem do cadastro
alter table public.profiles
  add column attribution jsonb not null default '{}'::jsonb,
  add column heard_from text;
comment on column public.profiles.attribution is 'Primeiro toque: utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, landing.';
comment on column public.profiles.heard_from is 'Resposta do cadastro: Instagram, YouTube, Grupo/comunidade, Indicação de mentor, Anúncio ou Outro.';

-- Só chaves conhecidas, textos curtos (o metadado vem do navegador)
create or replace function public.clean_attribution(raw jsonb)
returns jsonb language sql immutable as $$
  select coalesce(jsonb_object_agg(k, left(raw->>k, 200)), '{}'::jsonb)
  from unnest(array['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'landing']) as k
  where jsonb_typeof(raw) = 'object' and raw ? k and jsonb_typeof(raw->k) = 'string';
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  first_user boolean;
  start_credits integer;
  heard text := new.raw_user_meta_data->>'heard_from';
begin
  select not exists (select 1 from profiles) into first_user;
  select coalesce(initial_credits, 0) into start_credits from plans where id = 'free';
  if heard is not null and heard not in ('Instagram', 'YouTube', 'Grupo/comunidade', 'Indicação de mentor', 'Anúncio', 'Outro') then
    heard := 'Outro';
  end if;
  insert into profiles (id, email, full_name, role, credits, attribution, heard_from)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when first_user then 'admin' else 'user' end,
    coalesce(start_credits, 0),
    clean_attribution(coalesce(new.raw_user_meta_data->'attribution', '{}'::jsonb)),
    heard
  );
  if coalesce(start_credits, 0) > 0 then
    insert into credit_ledger (user_id, delta, reason) values (new.id, start_credits, 'Créditos iniciais');
  end if;
  return new;
end;
$$;

create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role;
    new.status := old.status;
    new.plan_id := old.plan_id;
    new.credits := old.credits;
    new.email := old.email;
    new.stripe_customer_id := old.stripe_customer_id;
    new.plan_paid_until := old.plan_paid_until;
    new.prepaid_renewed_at := old.prepaid_renewed_at;
    new.plan_cancel_at := old.plan_cancel_at;
    new.attribution := old.attribution;
    new.heard_from := old.heard_from;
  end if;
  return new;
end;
$$;

-- ========== supabase/migrations/0029_uso_gratis_atomico.sql ==========
-- 1 uso grátis por ferramenta (briefing de 12/11/2026, §2).
-- Corrige a corrida do clique duplo: antes, start_generation conferia o acesso (que conta as gerações grátis já
-- feitas) ANTES de travar o perfil, e duas chamadas ao mesmo tempo passavam as duas como grátis. Agora o perfil é
-- travado primeiro (for update), então a segunda chamada espera a primeira gravar e já conta o uso dela.
-- Também registra o evento tool_free_use_consumed na mesma transação.
create or replace function public.start_generation(p_user uuid, p_tool text, p_title text default '', p_kind text default 'image', p_cost integer default null)
returns public.generations
language plpgsql security definer set search_path = public as $$
declare
  acc record;
  p profiles;
  pl plans;
  t tools;
  cost integer := 0;
  gen_mode text;
  g generations;
begin
  select * into p from profiles where id = p_user for update;
  if p.id is null then
    raise exception 'TOOL_LOCKED';
  end if;
  if p.status = 'blocked' then
    raise exception 'USER_BLOCKED';
  end if;
  select * into acc from tool_access(p_user, p_tool);
  if acc.status in ('locked', 'disabled') then
    raise exception 'TOOL_LOCKED';
  end if;
  select * into pl from plans where id = p.plan_id;
  select * into t from tools where id = p_tool;

  gen_mode := case
    when p.role = 'admin' then 'admin'
    when acc.status = 'trial' then 'trial'
    when p_tool = any(coalesce(pl.tools, '{}')) then 'plan'
    else 'tool' end;

  -- Gerações grátis e de admin não gastam crédito. Planos BYOK usam a chave do cliente.
  if gen_mode in ('plan', 'tool') and not coalesce(pl.byok, false) then
    cost := coalesce(p_cost, t.credit_cost);
    if p.credits < cost then
      raise exception 'NO_CREDITS';
    end if;
    update profiles set credits = credits - cost where id = p_user;
    insert into credit_ledger (user_id, delta, reason, ref) values (p_user, -cost, 'Geração: ' || t.name, p_tool);
  end if;

  insert into generations (user_id, tool_id, title, kind, mode, credits_spent)
  values (p_user, p_tool, p_title, p_kind, gen_mode, cost)
  returning * into g;

  if gen_mode = 'trial' then
    insert into events (user_id, name, props) values (p_user, 'tool_free_use_consumed', jsonb_build_object('tool', p_tool, 'generation_id', g.id, 'plan', p.plan_id));
  end if;
  return g;
end;
$$;
revoke execute on function public.start_generation(uuid, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.start_generation(uuid, text, text, text, integer) to service_role;

-- O Editor de Vídeo roda no navegador e não gasta crédito: fica liberado no Lança Radar (não conta como uso grátis)
update public.plans set tools = array_append(tools, 'editor') where id = 'radar' and not ('editor' = any(tools));

-- ========== supabase/migrations/0030_checkout_kit.sql ==========
-- Checkout de resposta direta (briefing de 12/11/2026, §3): o order bump "Kit de 3 ofertas da semana" vira um tipo
-- de produto em Pagamentos. Ao vender, cria na conta do cliente as 3 ofertas que mais subiram na última mineração,
-- já com a referência do radar e o nicho (o resto do DNA sai da Análise da oferta, que tem 1 uso grátis).

alter table public.payment_products drop constraint if exists payment_products_grant_type_check;
alter table public.payment_products add constraint payment_products_grant_type_check
  check (grant_type in ('plan', 'tool', 'credits', 'kit'));

create or replace function public.grant_offer_kit(p_user uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  with top as (
    select r.* from radar_offers r
    where not r.sumiu
      and not exists (select 1 from offers o where o.user_id = p_user and o.radar_ref->>'offer_key' = r.offer_key)
    order by r.variacao desc nulls last, r.anuncios_ativos desc
    limit 3
  )
  insert into offers (user_id, nome, origem, fase, radar_ref, dna)
  select p_user, left(top.oferta, 120), 'radar', 'analise',
    jsonb_build_object('offer_key', top.offer_key, 'oferta', top.oferta, 'anunciante', top.anunciante, 'page_id', top.page_id,
      'nicho', top.nicho, 'link_ad_library', top.link_ad_library, 'anuncios_ativos', top.anuncios_ativos,
      'ultima_data', top.ultima_data, 'variacao', top.variacao, 'kit', true),
    case when coalesce(top.nicho, '') <> '' then jsonb_build_object('nicho', top.nicho) else '{}'::jsonb end
  from top;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.grant_offer_kit(uuid) from public, anon, authenticated;
grant execute on function public.grant_offer_kit(uuid) to service_role;

-- ========== supabase/migrations/0031_radar_completo.sql ==========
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

-- ========== supabase/migrations/0032_nichos_interesse.sql ==========
-- Nichos de interesse (17/11/2026): o cliente escolhe os nichos que quer acompanhar e o radar prioriza esses
-- nichos nas 3 da semana, nos filtros e nos alertas. Coluna do próprio perfil (o cliente edita a dele).
alter table public.profiles
  add column nichos_interesse text[] not null default '{}'
  check (cardinality(nichos_interesse) <= 20);
comment on column public.profiles.nichos_interesse is 'Nichos que o cliente quer acompanhar no radar (até 20).';
