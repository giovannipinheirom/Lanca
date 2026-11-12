-- Checkout de resposta direta (briefing de 12/11/2026, §3): o order bump "Kit de 3 ofertas da semana" vira um tipo
-- de produto em Pagamentos. Ao vender, cria na conta do cliente as 3 ofertas que mais subiram na última mineração,
-- já com a referência do radar e o nicho (o resto do DNA sai da Análise da oferta, que tem 1 uso grátis).

alter table public.payment_products drop constraint if exists payment_products_grant_type_check;
alter table public.payment_products add constraint payment_products_grant_type_check
  check (grant_type in ('plan', 'tool', 'credits', 'kit'));

create or replace function public.grant_offer_kit(p_user uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  with top as (
    select r.* from radar_offers r
    where not r.sumiu
      and not exists (select 1 from offers o where o.user_id = p_user and o.radar_ref->>'offer_key' = r.offer_key)
    order by r.variacao desc nulls last, r.anuncios_ativos desc
    limit 3
  )
  insert into offers (user_id, nome, origem, fase, radar_ref, dna)
  select p_user, left(top.oferta, 120), 'radar', 'analise',
    jsonb_build_object('offer_key', top.offer_key, 'oferta', top.oferta, 'anunciante', top.anunciante, 'page_id', top.page_id,
      'nicho', top.nicho, 'link_ad_library', top.link_ad_library, 'anuncios_ativos', top.anuncios_ativos,
      'ultima_data', top.ultima_data, 'variacao', top.variacao, 'kit', true),
    case when coalesce(top.nicho, '') <> '' then jsonb_build_object('nicho', top.nicho) else '{}'::jsonb end
  from top;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.grant_offer_kit(uuid) from public, anon, authenticated;
grant execute on function public.grant_offer_kit(uuid) to service_role;
