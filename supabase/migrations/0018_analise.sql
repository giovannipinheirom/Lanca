-- F4 — Análise e modelagem (plano, seções 4, 5, 8 e 9)
-- Duas ações de IA de texto, 1 crédito cada, cobradas por start_generation como o Robô de Copy.
-- O resultado fica em generations (tool analise/modelagem, offer_id preenchido), sem tabela nova.

insert into public.tools (id, name, description, credit_cost, free_trials, price_cents, sort, kind, included_credits, recurring, pitch)
values
  ('analise', 'Análise da oferta', 'Desmonta a oferta de referência: mecanismo, avatar, dor, funil e preço', 1, 0, null, 101, 'action', 0, false, ''),
  ('modelagem', 'Modelagem da oferta', 'Monta a oferta própria: promessa, mecanismo, bônus, bump, upsell, preço e ângulos', 1, 0, null, 102, 'action', 0, false, '')
on conflict (id) do nothing;

-- O fluxo da oferta vem do Básico para cima (seção 8); a compra avulsa de uma ferramenta não inclui
update public.plans set tools = array(select distinct unnest(tools || array['analise', 'modelagem']))
where id in ('basico', 'premium', 'pro');
