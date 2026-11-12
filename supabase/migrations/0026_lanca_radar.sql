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
