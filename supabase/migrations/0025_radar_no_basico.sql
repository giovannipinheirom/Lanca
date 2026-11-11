-- Decisão do Giovanni (11/11/2026): o radar inteiro também no Básico. O estudo de caso diz que o plano de entrada
-- precisa completar o ciclo (achar a oferta → gerar → subir); sem o radar, ele vira "isca". Os planos pagos
-- passam a se diferenciar por volume de créditos. Só muda o que ainda está no padrão de fábrica.
update public.plans
set radar = true
where id = 'basico' and radar = false;

update public.plans
set description = '30 créditos por mês, as ferramentas e o radar de ofertas inteiro, atualizado 2x por semana'
where id = 'basico' and description = '30 créditos por mês para usar em todas as ferramentas (1 crédito por uso de IA)';
