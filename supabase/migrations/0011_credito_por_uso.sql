-- Créditos simples (25/10/2026, definido com o dono): cada uso de IA custa 1 crédito, cada ferramenta
-- é vendida sozinha por R$ 29 com os créditos que o admin definir, e o plano Free vira "Teste"
-- (cada ferramenta tem o próprio teste grátis em tools.free_trials). Tudo editável no admin.

-- Custo das ações extras com IA dentro da ferramenta (antes fixo no código):
-- edição/seção de página com IA, legenda IA e imagem dentro de carrossel ou slide
alter table public.tools add column extra_credit_cost integer not null default 1 check (extra_credit_cost >= 0);

-- 1 crédito por uso em todas as ferramentas; R$ 29 cada; 20 créditos inclusos na compra.
-- Só troca o que ainda está no padrão de fábrica (0008/0009), para não apagar ajustes do admin.
update public.tools set credit_cost = 1
where (id, credit_cost) in (('criativos', 5), ('thumbnails', 5), ('fotos', 5), ('influencer', 5), ('copies', 2),
  ('paginas', 8), ('carrosseis', 2), ('slides', 3), ('videos', 60));
update public.tools set price_cents = 2900 where price_cents in (2700, 4700);
update public.tools set included_credits = 20 where included_credits in (100, 200);

-- Com 1 crédito por uso, os pacotes e planos foram divididos por 5 para manter a conta
-- (antes, uma imagem custava 5 créditos)
update public.plans set name = 'Teste',
  description = 'Modo teste: experimente cada ferramenta com as gerações grátis dela'
where id = 'free';
update public.plans set initial_credits = 30, monthly_credits = 30,
  description = '30 créditos por mês para usar em todas as ferramentas (1 crédito por uso de IA)'
where id = 'basico' and monthly_credits = 150;
update public.plans set initial_credits = 100, monthly_credits = 100,
  description = '100 créditos por mês em todas as ferramentas (1 crédito por uso de IA)'
where id = 'premium' and monthly_credits = 500;
update public.credit_packs set credits = case credits when 100 then 20 when 300 then 60 when 1000 then 200 end
where (credits, price_cents) in ((100, 2900), (300, 7900), (1000, 24700));
