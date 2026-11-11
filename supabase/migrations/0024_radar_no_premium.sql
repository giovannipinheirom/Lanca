-- Estudo de caso de 11/11/2026 (decisão do Giovanni): o motivo nº 1 de compra é escolher a oferta certa, e isso é
-- o radar. O plano principal (Premium) passa a ter o radar inteiro; o Pro continua com radar e vende volume.
-- Só muda o que ainda está no padrão de fábrica: se o admin já mexeu no plano, nada é tocado.
update public.plans
set radar = true
where id = 'premium' and radar = false;

update public.plans
set description = '100 créditos por mês, as ferramentas e o radar de ofertas inteiro, atualizado 2x por semana'
where id = 'premium' and description = '100 créditos por mês em todas as ferramentas (1 crédito por uso de IA)';

update public.plans
set description = '300 créditos por mês para mais volume e variações, as ferramentas e o radar de ofertas inteiro'
where id = 'pro' and description = '300 créditos por mês, as 9 ferramentas e o radar de ofertas inteiro, atualizado 2x por semana';
