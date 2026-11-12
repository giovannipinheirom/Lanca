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
