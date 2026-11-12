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
