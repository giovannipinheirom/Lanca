-- F0 — Preparar para vender (plano "Lança + Low Ticket OS", seção 9)
-- 1) Vídeo passa a custar 8 créditos (≈ R$ 4,40 por clipe; com 1 crédito a margem era de -217% a -280%).
-- 2) O bucket `generations` deixa de ser público: o app mostra os arquivos por links assinados.
--    O banco continua guardando o link na forma pública; o navegador troca por um link assinado
--    (src/lib/backend/signedStorage.ts) e as Edge Functions baixam com a chave de serviço.
-- 3) Imagens de páginas vão para o bucket público `page-assets`, porque a página publicada abre sem login.

-- 1) Só troca se ainda estiver no padrão de fábrica da 0011 (1 crédito), para não apagar ajuste do admin
update public.tools set credit_cost = 8 where id = 'videos' and credit_cost = 1;

-- 2) Bucket privado
update storage.buckets set public = false where id = 'generations';

-- O admin vê (e assina) os arquivos de todos os clientes, como já vê as gerações
create policy "generations files admin read" on storage.objects for select
  using (bucket_id = 'generations' and is_admin());

-- Influencers prontos: o cliente que usa um influencer público (ou a cópia dele) lê as fotos que estão nele
create policy "generations files influencer read" on storage.objects for select
  using (
    bucket_id = 'generations'
    and (storage.foldername(name))[2] = 'influencer'
    and exists (
      select 1 from public.influencers i
      where (i.public or i.user_id = auth.uid())
        and position(storage.objects.name in i.photos::text || ' ' || array_to_string(i.refs, ' ') || ' ' || coalesce(i.cover_url, '')) > 0
    )
  );

-- 3) Bucket público das imagens de página; cada cliente grava só na própria pasta
insert into storage.buckets (id, name, public) values ('page-assets', 'page-assets', true) on conflict do nothing;
create policy "page assets own" on storage.objects for all
  using (bucket_id = 'page-assets' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'page-assets' and (storage.foldername(name))[1] = auth.uid()::text);
