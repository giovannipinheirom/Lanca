-- Editor de Vídeo (09/11/2026): a 10ª ferramenta, um editor no estilo CapCut para os criativos.
-- Roda inteiro no navegador (corta, junta, textos, música, exporta MP4/WebM): não chama IA nem servidor, então não
-- custa crédito (credit_cost 0) e não passa por start_generation.
insert into public.tools (id, name, description, credit_cost, extra_credit_cost, free_trials, price_cents, sort, included_credits, recurring, pitch)
values (
  'editor', 'Editor de Vídeo', 'Corte, textos e música nos seus criativos', 0, 0, 0, null, 10, 0, true,
  'Edite seus criativos em vídeo no navegador: corte, junte, coloque textos e música e exporte pronto para anunciar.'
)
on conflict (id) do nothing;

-- Entra em todos os planos pagos que já têm as ferramentas; o plano Teste fica de fora
update public.plans
set tools = array_append(tools, 'editor')
where id <> 'free' and 'criativos' = any(tools) and not ('editor' = any(tools));
