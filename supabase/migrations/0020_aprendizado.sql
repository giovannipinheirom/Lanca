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
