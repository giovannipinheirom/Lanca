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
