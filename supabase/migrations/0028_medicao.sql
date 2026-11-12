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
