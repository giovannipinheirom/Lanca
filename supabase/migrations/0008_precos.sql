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
