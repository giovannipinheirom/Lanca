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
