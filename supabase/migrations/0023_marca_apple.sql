-- Interface no padrão Apple (pedido do Giovanni em 10/11/2026): o destaque de fábrica passa a ser o azul
-- de ação #0071E3 e os títulos usam a fonte do sistema (San Francisco nos aparelhos Apple; "Inter" nos outros).
-- Continua white label: só troca o que ainda está no padrão de fábrica, para não apagar a marca do admin.
alter table public.branding alter column primary_color set default '#0071e3';
alter table public.branding alter column accent_color set default '#0071e3';
alter table public.branding alter column font_display set default 'Inter';

update public.branding set primary_color = '#0071e3', updated_at = now() where lower(primary_color) = '#ff4d1a';
update public.branding set accent_color = '#0071e3', updated_at = now() where lower(accent_color) = '#ff4d1a';
update public.branding set font_display = 'Inter', updated_at = now() where font_display = 'Cabinet Grotesk';
