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
