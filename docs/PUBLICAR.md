# Publicar o Lança (F0 a F7) — roteiro

Tudo abaixo mexe em produção. Pela regra 14.4 do plano, **cada bloco só roda com o "sim" do Giovanni**.
Projeto Supabase: `sqvomkvubducwswmimqz` (us-east-1). No Windows, use `npx.cmd` no lugar de `npx`.

## 0. Antes de começar
1. Backup: Supabase > Database > Backups (confira que existe um de hoje) ou
   `npx.cmd supabase@2.121.0 db dump --linked -f backup-antes-f0.sql`.
2. Conferir páginas publicadas que usam imagens do bucket `generations` (elas quebram quando o bucket fica privado):
   ```sql
   select slug, name from pages where published and html like '%/storage/v1/object/public/generations/%';
   ```
   Se aparecer alguma, abrir no editor e trocar as imagens (elas sobem agora para `page-assets`).
3. Juntar os branches na ordem: `fase-f0-preparar` → `fase-d-sistema-visual` → `fase-f1-radar` → `fase-f2-ofertas` →
   `fase-f3-a-f6` → `fase-d2-f7` (cada um já contém o anterior; basta o último). Rodar antes:
   `npm run build`, `npm run lint`, `npm test`, `npm run test:sql`, `npm run check:functions`.

## 1. Banco (migrações 0013 a 0021)
Rodar em ordem, cada arquivo de `supabase/migrations` (SQL Editor ou CLI):
```bash
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0013_preparar_venda.sql
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0014_marca_v2.sql
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0015_radar.sql
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0016_ofertas.sql
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0017_conhecimento.sql
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0018_analise.sql
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0019_resultados.sql
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0020_aprendizado.sql
npx.cmd supabase@2.121.0 db query --linked -f supabase/migrations/0021_stripe_lgpd.sql
```
Conferir: `select id, public from storage.buckets;` (generations = false, page-assets = true),
`select id, kind, credit_cost from tools order by sort;` (vídeo 8; analise/modelagem/consultor como action),
`select id, price_cents, radar from plans;` (pro = 19700, radar true).

Agendar a renovação dos planos pagos de uma vez (anual no Pix). Database > Extensions > ligar `pg_cron`, depois:
```sql
select cron.schedule('renovar-planos-pre-pagos', '15 3 * * *', $$select * from public.renew_prepaid_plans()$$);
```

## 2. Segredos das funções
Supabase > Edge Functions > Secrets (ou `secrets set --env-file`):
| Segredo | Para quê |
|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_...` no teste; `sk_live_...` só quando for vender de verdade |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` do endpoint criado no passo 4 |
| `SITE_URL` | endereço do site (volta do portal do Stripe), ex.: `https://lanca.app` |
Os de antes continuam (`API_KEYS_SECRET`, `WEBHOOK_TOKEN`, `GOOGLE_API_KEY`, opcionais).

## 3. Funções (todas mudaram ou são novas)
```bash
npx.cmd supabase@2.121.0 functions deploy analyze-offer --project-ref sqvomkvubducwswmimqz --use-api
npx.cmd supabase@2.121.0 functions deploy build-offer --project-ref sqvomkvubducwswmimqz --use-api
npx.cmd supabase@2.121.0 functions deploy advise --project-ref sqvomkvubducwswmimqz --use-api
npx.cmd supabase@2.121.0 functions deploy stripe-portal --project-ref sqvomkvubducwswmimqz --use-api
npx.cmd supabase@2.121.0 functions deploy stripe-webhook --project-ref sqvomkvubducwswmimqz --use-api --no-verify-jwt
npx.cmd supabase@2.121.0 functions deploy payment-webhook --project-ref sqvomkvubducwswmimqz --use-api --no-verify-jwt
```
E as que usam o executor comum ou o contexto da oferta: `generate-creative`, `generate-image`, `generate-copy`,
`generate-influencer`, `generate-carousel`, `generate-page`, `generate-video`, `analyze-thumbnail`, `copy-masters`,
`assistant-chat`, `api-keys`, `youtube-search` (mesmo comando, sem `--no-verify-jwt`).

## 4. Stripe (modo teste primeiro)
1. Settings > Payment methods: ligar **Pix** (pagamento único; o Pix Automático recorrente não existe para conta BR).
2. Produtos e preços: Básico, Premium e Pro mensais (cartão); recargas (pagamento único, cartão + Pix);
   Pro anual (pagamento único, cartão + Pix).
3. Para cada preço, um **Payment Link**; colar o link em Administração > Planos (checkout) e > Ferramentas.
   O app já manda `prefilled_email` do cliente.
4. Administração > Pagamentos > Novo produto: provedor **Stripe**, ID do preço `price_...`, o que libera; no anual,
   "meses" = 12.
5. Developers > Webhooks > endpoint `https://sqvomkvubducwswmimqz.supabase.co/functions/v1/stripe-webhook` com
   `checkout.session.completed`, `invoice.paid`, `customer.subscription.deleted`, `charge.refunded`; copiar o
   `whsec_...` para o segredo do passo 2.
6. Settings > Billing > Customer portal: ligar troca de cartão, faturas e cancelamento.
7. Teste: comprar com o cartão `4242 4242 4242 4242` e com Pix de teste; conferir em Administração > Pagamentos >
   Últimas notificações (`processed`) e o plano do cliente. Reembolsar e conferir a retirada.

## 5. Antes de vender (seção 10 do plano)
- Termos e Privacidade (`/termos`, `/privacidade`): trocar os `[INSERIR ...]` (razão social, CNPJ, encarregado,
  e-mail de suporte) e revisar com um advogado.
- Supabase Auth: religar **Confirm email**, domínio próprio + Site URL, SMTP próprio.
- Google Cloud: limite de gasto/alertas na chave de IA; CAPTCHA no cadastro (Supabase Auth > Bot protection).
- Base de conhecimento (Administração): trocar os 3 textos iniciais pelo conteúdo das skills do Low Ticket OS,
  conferindo `LICENSE`/`PROVENANCE.md` de cada uma.
- Teste real de IA (gasta créditos): uma análise, uma modelagem e um consultor numa oferta de teste.
- Radar: primeira mineração real em Administração > Mineração; combinar as duas por semana (segunda e quinta).
- Stripe em modo live só depois de tudo acima: trocar `STRIPE_SECRET_KEY` e refazer os passos 2 a 5 do Stripe.
