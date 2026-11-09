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
