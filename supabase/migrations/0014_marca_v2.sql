-- Fase D — identidade nova do Lança (plano "Lança + Low Ticket OS", seção 12.2, aprovada em 08/11/2026):
-- destaque laranja de sinal #FF4D1A (um só; o "accent" acompanha o principal, sem gradiente),
-- títulos em Cabinet Grotesk (hospedada no app) e frase nova.
-- Continua white label: só troca o que ainda está no padrão de fábrica, para não apagar a marca do admin.
alter table public.branding alter column primary_color set default '#ff4d1a';
alter table public.branding alter column accent_color set default '#ff4d1a';
alter table public.branding alter column font_display set default 'Cabinet Grotesk';
alter table public.branding alter column tagline set default 'Ofertas low ticket do radar à decisão de escalar';

update public.branding set primary_color = '#ff4d1a', updated_at = now() where lower(primary_color) = '#3b5bfd';
update public.branding set accent_color = '#ff4d1a', updated_at = now() where lower(accent_color) = '#7c3aed';
update public.branding set font_display = 'Cabinet Grotesk', updated_at = now() where font_display = 'Sora';
update public.branding set tagline = 'Ofertas low ticket do radar à decisão de escalar', updated_at = now()
where tagline = 'Seu hub de geração com IA';
