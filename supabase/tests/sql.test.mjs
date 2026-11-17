// Roda as migrações num Postgres local (PGlite) com um "Supabase de mentira"
// (schemas auth e storage, papéis anon/authenticated) e testa regras de acesso e créditos.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";

const root = process.argv[2] ?? process.cwd();
const db = new PGlite();
let failures = 0;
const ok = (cond, label) => { console.log(`${cond ? "OK  " : "FAIL"} ${label}`); if (!cond) failures++; };
const expectError = async (sql, params, match, label) => {
  try { await db.query(sql, params); ok(false, `${label} (deveria falhar)`); }
  catch (e) { ok(match.test(e.message), `${label} -> ${e.message}`); }
};

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;

  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (id serial primary key, bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select string_to_array(name, '/') $$;
  grant usage on schema storage to anon, authenticated;
`);

for (const f of ["0001_base.sql", "0002_criativos.sql", "0003_thumbs_fotos.sql", "0004_paginas.sql", "0005_carrosseis.sql", "0006_influencer_videos.sql", "0007_slides.sql", "0008_precos.sql", "0009_funil_ferramentas.sql", "0010_landing.sql", "0011_credito_por_uso.sql", "0012_marca_lanca.sql", "0013_preparar_venda.sql", "0014_marca_v2.sql", "0015_radar.sql", "0016_ofertas.sql", "0017_conhecimento.sql", "0018_analise.sql", "0019_resultados.sql", "0020_aprendizado.sql", "0021_stripe_lgpd.sql", "0022_editor.sql", "0023_marca_apple.sql", "0024_radar_no_premium.sql", "0025_radar_no_basico.sql", "0026_lanca_radar.sql", "0027_cancelar_assinatura.sql", "0028_medicao.sql", "0029_uso_gratis_atomico.sql", "0030_checkout_kit.sql", "0031_radar_completo.sql", "0032_nichos_interesse.sql"]) {
  try {
    // pgcrypto existe no Supabase; aqui gen_random_uuid() já vem embutido no Postgres
    await db.exec(readFileSync(`${root}/supabase/migrations/${f}`, "utf8").replace("create extension if not exists pgcrypto;", ""));
    ok(true, `migração ${f}`);
  } catch (e) {
    ok(false, `migração ${f}: ${e.message}`);
    process.exit(1);
  }
}

const ADMIN = "00000000-0000-0000-0000-000000000001";
const USER = "00000000-0000-0000-0000-000000000002";
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'admin@x.com', '{"full_name":"Admin"}'), ($2, 'cliente@x.com', '{}')`, [ADMIN, USER]);
const prof = (await db.query("select id, role, plan_id, credits, full_name from profiles order by email")).rows;
ok(prof.find((p) => p.id === ADMIN)?.role === "admin", "primeiro usuário vira admin");
ok(prof.find((p) => p.id === USER)?.role === "user" && prof.find((p) => p.id === USER)?.full_name === "cliente", "segundo usuário é cliente com nome do e-mail");

// --- Como o cliente logado (papel authenticated) ---
const asUser = async (id, fn) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${id}', false);`);
  try { await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`); }
};

await asUser(USER, async () => {
  const acc = (await db.query("select * from my_tool_access() order by tool_id")).rows;
  ok(acc.find((a) => a.tool_id === "criativos")?.status === "trial" && acc.find((a) => a.tool_id === "criativos")?.trials_left === 1, "cliente Free tem 1 geração grátis em Criativos");
  ok(acc.find((a) => a.tool_id === "videos")?.status === "trial", "Vídeos tem 1 geração grátis (0026; limitada a 9:16 e 15 s na função)");
  ok(acc.find((a) => a.tool_id === "slides")?.status === "trial", "Slides liberado (1 geração grátis no Free)");
  await expectError("select grant_credits($1, 1000, 'hack')", [USER], /permission denied/, "cliente NÃO consegue se dar créditos");
  await expectError("select start_generation($1, 'criativos')", [USER], /permission denied/, "cliente NÃO chama start_generation direto");
  await expectError("select tool_access($1, 'criativos')", [USER], /permission denied/, "cliente NÃO consulta acesso de outros");
  await expectError("select admin_adjust_credits($1, 500, 'x')", [USER], /FORBIDDEN/, "cliente NÃO usa ajuste de admin");
  await db.query("update profiles set credits = 99999, role = 'admin', full_name = 'Novo Nome' where id = $1", [USER]);
  const me = (await db.query("select credits, role, full_name from profiles where id = $1", [USER])).rows[0];
  ok(me.credits === 0 && me.role === "user" && me.full_name === "Novo Nome", "cliente muda o nome, mas não créditos nem papel");
  const others = (await db.query("select id from profiles")).rows;
  ok(others.length === 1, "cliente só enxerga o próprio perfil");
  const brand = (await db.query("select app_name from branding")).rows;
  ok(brand[0]?.app_name === "Lança", "marca é legível (nome Lança)");
});

// Chave de API: cliente vê o final, não o texto cifrado
await db.query("insert into api_keys (user_id, provider, ciphertext, last4) values ($1, 'google', 'segredo-cifrado', 'abcd')", [USER]);
await asUser(USER, async () => {
  const k = (await db.query("select provider, last4 from api_keys")).rows;
  ok(k.length === 1 && k[0].last4 === "abcd", "cliente vê provedor e final da chave");
  await expectError("select ciphertext from api_keys", [], /permission denied/, "cliente NÃO lê a chave cifrada");
});

// --- Como o servidor (Edge Function com chave de serviço = superusuário aqui) ---
const start = (tool = "criativos") => db.query("select * from start_generation($1, $2, 'teste', 'image')", [USER, tool]);
const g1 = (await start()).rows[0];
ok(g1.mode === "trial" && g1.credits_spent === 0, "geração grátis não gasta créditos");
await expectError("select * from start_generation($1, 'criativos', 't', 'image')", [USER], /TOOL_LOCKED/, "segunda geração sem plano é bloqueada");

const planRow = (id) => db.query("select price_cents, byok, initial_credits, monthly_credits from plans where id = $1", [id]).then((r) => r.rows[0]);
const bas = await planRow("basico");
const pre = await planRow("premium");
ok(bas.price_cents === 3700 && !bas.byok && bas.monthly_credits === 30, "Básico: R$ 37 com 30 créditos/mês, sem chave própria");
ok(pre.price_cents === 11900 && pre.monthly_credits === 100, "Premium: R$ 119 com 100 créditos/mês");
ok((await db.query("select name from plans where id = 'free'")).rows[0].name === "Teste", "plano Free virou Teste");
const costs = (await db.query("select id, credit_cost, extra_credit_cost from tools")).rows;
ok(costs.filter((t) => t.id !== "editor").every((t) => (t.id === "videos" ? t.credit_cost === 8 : t.credit_cost === 1) && t.extra_credit_cost === 1), "uso de IA custa 1 crédito, vídeo custa 8 (0013)");
const editor = costs.find((t) => t.id === "editor");
ok(editor && editor.credit_cost === 0 && editor.extra_credit_cost === 0, "Editor de Vídeo roda no navegador e não custa crédito (0022)");
const editorPlans = (await db.query("select id from plans where 'editor' = any(tools) order by id")).rows.map((r) => r.id);
ok(!editorPlans.includes("free") && editorPlans.includes("basico") && editorPlans.includes("premium"), "Editor entra nos planos pagos, não no Teste (0022)");

await db.query("select admin_set_plan($1, 'premium')", [USER]);
let credits = (await db.query("select credits from profiles where id = $1", [USER])).rows[0].credits;
ok(credits === 100, "plano Premium dá 100 créditos");
const g3 = (await start()).rows[0];
credits = (await db.query("select credits from profiles where id = $1", [USER])).rows[0].credits;
ok(g3.mode === "plan" && g3.credits_spent === 1 && credits === 99, "criativo no Premium desconta 1 crédito");
await db.query("select refund_generation($1)", [g3.id]);
credits = (await db.query("select credits from profiles where id = $1", [USER])).rows[0].credits;
ok(credits === 100, "falha devolve os créditos");
const gImg = (await db.query("select * from start_generation($1, 'carrosseis', 'img', 'image', 5)", [USER])).rows[0];
ok(gImg.credits_spent === 5, "imagem de carrossel cobra o custo informado (5), não o do roteiro (2)");
await db.query("select refund_generation($1)", [gImg.id]);

await db.query("update profiles set credits = 0 where id = $1", [USER]);
await expectError("select * from start_generation($1, 'criativos', 't', 'image')", [USER], /NO_CREDITS/, "sem créditos suficientes bloqueia");

// Planos com chave própria continuam possíveis (criados pelo admin)
await db.query("insert into plans (id, name, price_cents, byok, tools) values ('byok_teste', 'BYOK teste', 2000, true, (select tools from plans where id = 'premium'))");
await db.query("select admin_set_plan($1, 'byok_teste')", [USER]);
const g4 = (await start("fotos")).rows[0];
ok(g4.mode === "plan" && g4.credits_spent === 0, "plano com chave própria não gasta créditos");

// Cliente pode esconder/salvar a geração, mas não mexer no custo
await asUser(USER, async () => {
  await db.query("update generations set saved = true, hidden = false where id = $1", [g4.id]);
  const row = (await db.query("select saved from generations where id = $1", [g4.id])).rows[0];
  ok(row?.saved === true, "cliente salva a geração na biblioteca");
  await expectError("update generations set credits_spent = 0 where id = $1", [g4.id], /permission denied/, "cliente NÃO altera custo da geração");
});

// Admin pela interface
await asUser(ADMIN, async () => {
  await db.query("select admin_adjust_credits($1, 50, 'bônus')", [USER]);
  const all = (await db.query("select count(*)::int as n from profiles")).rows[0].n;
  ok(all === 2, "admin enxerga todos os clientes");
  const ov = (await db.query("select * from admin_overview")).rows[0];
  ok(Number(ov.total_users) === 2 && Number(ov.mrr_cents) === 2000, "visão geral do admin (clientes e receita)");
  await db.query("insert into templates (tool_id, name, image_url) values ('fotos', 'Teste', 'https://x/y.png')");
});

// Curtidas dos modelos
const t = (await db.query("select id from templates where name = 'Teste'")).rows[0];
await asUser(USER, async () => {
  await db.query("insert into template_favorites (user_id, template_id) values ($1, $2)", [USER, t.id]);
});
ok((await db.query("select likes from templates where id = $1", [t.id])).rows[0].likes === 1, "favoritar soma curtida");
await asUser(USER, async () => {
  await db.query("delete from template_favorites where template_id = $1", [t.id]);
});
ok((await db.query("select likes from templates where id = $1", [t.id])).rows[0].likes === 0, "desfavoritar tira curtida");

// --- Fase 5: Páginas ---
const USER2 = "00000000-0000-0000-0000-000000000003";
await db.query("insert into auth.users (id, email) values ($1, 'outro@x.com')", [USER2]);
const charge = (user, cost = 1) => db.query("select charge_tool_credits($1, 'paginas', $2, 'Edição de página') as n", [user, cost]);

ok((await charge(USER)).rows[0].n === 0, "edição com IA em plano com chave própria não gasta créditos");
await db.query("select admin_set_plan($1, 'premium')", [USER]);
const before = (await db.query("select credits from profiles where id = $1", [USER])).rows[0].credits;
ok((await charge(USER)).rows[0].n === 1, "edição com IA no Premium cobra 1 crédito");
ok((await db.query("select credits from profiles where id = $1", [USER])).rows[0].credits === before - 1, "crédito da edição sai do saldo");
await expectError("select charge_tool_credits($1, 'paginas', 1, 'x')", [USER2], /EDIT_NEEDS_ACCESS/, "quem só tem geração grátis não edita com IA");
await db.query("insert into generations (user_id, tool_id, mode) values ($1, 'paginas', 'trial')", [USER2]);
await expectError("select charge_tool_credits($1, 'paginas', 1, 'x')", [USER2], /TOOL_LOCKED/, "sem acesso às Páginas a edição é bloqueada");
await asUser(USER, async () => {
  await expectError("select charge_tool_credits($1, 'paginas', 1, 'x')", [USER], /permission denied/, "cliente NÃO chama a cobrança direto");
  await db.query("insert into pages (user_id, name, html, slug) values ($1, 'Minha página', '<h1>Oi</h1>', 'minha-pagina')", [USER]);
  ok((await db.query("select id from pages")).rows.length === 1, "cliente cria e vê a própria página");
});
await asUser(USER2, async () => {
  ok((await db.query("select id from pages")).rows.length === 0, "outro cliente NÃO vê a página");
  await expectError("insert into pages (user_id, name) values ($1, 'x')", ["00000000-0000-0000-0000-000000000002"], /row-level security/, "cliente NÃO cria página em nome de outro");
});
await db.exec("set role anon");
ok((await db.query("select * from published_page('minha-pagina')")).rows.length === 0, "página não publicada não abre pelo link");
await db.exec("reset role");
await db.query("update pages set published = true where slug = 'minha-pagina'");
await db.exec("set role anon");
const pub = (await db.query("select * from published_page('Minha-Pagina')")).rows;
ok(pub.length === 1 && pub[0].html === "<h1>Oi</h1>", "página publicada abre pelo link, sem login");
ok((await db.query("select * from pages")).rows.length === 0, "visitante NÃO lê a tabela de páginas");
await db.exec("reset role");
await expectError("insert into pages (user_id, slug) values ($1, 'X Y')", [USER], /check constraint/, "endereço da página só aceita letras minúsculas, números e hífen");

// --- Fase 6: Carrosséis ---
await asUser(USER, async () => {
  await db.query(`insert into carousels (user_id, name, format, data) values ($1, 'Meu carrossel', '4:5', '{"slides":[]}')`, [USER]);
  ok((await db.query("select id from carousels")).rows.length === 1, "cliente cria e vê o próprio carrossel");
  await expectError("insert into carousels (user_id, format) values ($1, '2:1')", [USER], /check constraint/, "formato de carrossel inválido é recusado");
});
await asUser(USER2, async () => {
  ok((await db.query("select id from carousels")).rows.length === 0, "outro cliente NÃO vê o carrossel");
  ok((await db.query("update carousels set name = 'x' where user_id = $1 returning id", [USER])).rows.length === 0, "outro cliente NÃO altera o carrossel");
});
await db.exec("set role anon");
ok((await db.query("select * from carousels")).rows.length === 0, "visitante NÃO lê carrosséis");
await db.exec("reset role");

// --- Fase 7: Influencer IA ---
await asUser(USER, async () => {
  await db.query("insert into influencers (user_id, name, public) values ($1, 'Maya', true)", [USER]);
  const row = (await db.query("select public from influencers where name = 'Maya'")).rows[0];
  ok(row?.public === false, "cliente NÃO publica influencer na biblioteca da plataforma");
});
await asUser(ADMIN, async () => {
  await db.query("insert into influencers (user_id, name, public) values ($1, 'Pronta', true)", [ADMIN]);
  ok((await db.query("select public from influencers where name = 'Pronta'")).rows[0]?.public === true, "admin publica influencer pronto");
});
await asUser(USER2, async () => {
  const names = (await db.query("select name from influencers order by name")).rows.map((r) => r.name);
  ok(names.length === 1 && names[0] === "Pronta", "outro cliente vê só os influencers prontos, não os de outros clientes");
  ok((await db.query("update influencers set name = 'x' where name = 'Pronta' returning id")).rows.length === 0, "cliente NÃO altera influencer pronto");
});
await expectError("insert into influencers (user_id, name, age) values ($1, 'Teen', 15)", [USER], /check constraint/, "influencer precisa ter 18 anos ou mais");

// --- Fase 8: Slides ---
await asUser(USER, async () => {
  await db.query("insert into carousels (user_id, name, format, kind) values ($1, 'Minha aula', '16:9', 'slides')", [USER]);
  ok((await db.query("select kind from carousels where name = 'Minha aula'")).rows[0]?.kind === "slides", "apresentação de slides fica na mesma tabela, com kind = slides");
  await expectError("insert into carousels (user_id, kind) values ($1, 'video')", [USER], /check constraint/, "tipo inválido é recusado");
});

// --- Preços (0008): renovação completa o saldo até o limite ---
await db.query("select admin_set_plan($1, 'premium')", [USER]);
await db.query("update profiles set credits = 24 where id = $1", [USER]);
ok((await db.query("select renew_plan_credits($1, 'premium') as n", [USER])).rows[0].n === 76, "renovação completa de 24 até 100 (soma 76)");
ok((await db.query("select credits from profiles where id = $1", [USER])).rows[0].credits === 100, "saldo volta ao limite do plano");
await db.query("update profiles set credits = 160 where id = $1", [USER]);
ok((await db.query("select renew_plan_credits($1, 'premium') as n", [USER])).rows[0].n === 0, "quem tem mais que o limite não ganha nem perde na renovação");
ok((await db.query("select credits from profiles where id = $1", [USER])).rows[0].credits === 160, "saldo acima do limite fica como está");
await asUser(USER, async () => {
  await expectError("select renew_plan_credits($1, 'premium')", [USER], /permission denied/, "cliente NÃO chama a renovação direto");
});

// --- Funil por ferramenta (0009): compra avulsa libera a ferramenta e os créditos dela ---
await db.query("select admin_set_plan($1, 'free')", [USER2]);
await db.query("update profiles set credits = 0 where id = $1", [USER2]);
ok((await db.query("select grant_tool_purchase($1, 'criativos') as n", [USER2])).rows[0].n === 20, "compra de Criativos soma os 20 créditos inclusos");
ok((await db.query("select status from tool_access($1, 'criativos')", [USER2])).rows[0].status === "full", "compra libera a ferramenta");
const g = (await db.query("select mode, credits_spent from start_generation($1, 'criativos', 't', 'image')", [USER2])).rows[0];
ok(g.mode === "tool" && g.credits_spent === 1, "quem comprou só a ferramenta gera com os créditos dela (1 por uso)");
ok((await db.query("select status from tool_access($1, 'thumbnails')", [USER2])).rows[0].status !== "full", "as outras ferramentas continuam como upsell");
await db.query("select grant_tool_purchase($1, 'videos')", [USER2]);
ok((await db.query("select credit_limit($1) as n", [USER2])).rows[0].n === 40, "limite mensal soma as ferramentas compradas (20 + 20)");
await db.query("update profiles set credits = 5 where id = $1", [USER2]);
ok((await db.query("select grant_tool_purchase($1, 'criativos', true) as n", [USER2])).rows[0].n === 35, "renovação da ferramenta completa até o limite");
await db.query("select admin_set_plan($1, 'basico')", [USER2]);
await db.query("update profiles set credits = 0 where id = $1", [USER2]);
ok((await db.query("select renew_plan_credits($1, 'basico') as n", [USER2])).rows[0].n === 70, "renovação do plano conta as ferramentas avulsas (30 + 40)");
const packs = (await db.query("select credits, price_cents from credit_packs order by sort")).rows;
// 0026 acrescentou o pacote de 20 créditos (downsell); todos seguem mais caros por crédito que o plano
ok(packs.length === 4 && packs.every((p) => p.price_cents / p.credits > 11900 / 500), "pacotes de recarga custam mais por crédito que o Premium");
ok((await db.query("select price_cents, included_credits from tools where id = 'thumbnails'")).rows[0].price_cents === 2900, "cada ferramenta sai por R$ 29");
await asUser(USER, async () => {
  ok((await db.query("select id from credit_packs")).rows.length === 4, "cliente vê os pacotes de recarga");
  await expectError("insert into credit_packs (name, credits) values ('x', 9)", [], /row-level security/, "cliente NÃO cria pacote");
  await expectError("select grant_tool_purchase($1, 'paginas')", [USER], /permission denied/, "cliente NÃO se libera ferramenta");
  await expectError("select credit_limit($1)", [USER], /permission denied/, "cliente NÃO consulta limite direto");
});

// --- Landing page (0010): visitante lê, só o admin edita ---
await db.exec("set role anon");
ok((await db.query("select content from landing_page where id = 1")).rows.length === 1, "visitante lê a landing page sem login");
await db.exec("reset role");
await asUser(USER, async () => {
  ok((await db.query(`update landing_page set content = '{"headline":"hack"}' returning id`)).rows.length === 0, "cliente NÃO altera a landing page");
});
await asUser(ADMIN, async () => {
  await db.query(`update landing_page set content = '{"vsl":"https://youtu.be/x"}' where id = 1`);
  ok((await db.query("select content->>'vsl' as v from landing_page")).rows[0].v === "https://youtu.be/x", "admin salva a VSL");
});

// --- F0 (0013): bucket de gerações privado, leitura por dono/admin/influencer público; page-assets público ---
const buckets = Object.fromEntries((await db.query("select id, public from storage.buckets")).rows.map((b) => [b.id, b.public]));
ok(buckets.generations === false && buckets["page-assets"] === true, "bucket generations privado e page-assets público");
await db.exec("grant select, insert on storage.objects to authenticated; grant usage on sequence storage.objects_id_seq to authenticated;");
await db.query(`insert into storage.objects (bucket_id, name) values
  ('generations', $1 || '/criativos/a.png'), ('generations', $2 || '/influencer/pub.png'),
  ('generations', $2 || '/influencer/privado.png'), ('generations', $3 || '/criativos/b.png')`, [USER, ADMIN, USER2]);
await db.query(`insert into influencers (user_id, name, public, photos) values ($1, 'Pronto', true, $2::jsonb)`,
  [ADMIN, JSON.stringify([{ url: `https://x.supabase.co/storage/v1/object/public/generations/${ADMIN}/influencer/pub.png`, tag: "rosto" }])]);
await asUser(USER, async () => {
  const names = (await db.query("select name from storage.objects where bucket_id = 'generations'")).rows.map((r) => r.name);
  ok(names.includes(`${USER}/criativos/a.png`), "cliente lê os próprios arquivos");
  ok(names.includes(`${ADMIN}/influencer/pub.png`), "cliente lê a foto de um influencer público");
  ok(!names.includes(`${ADMIN}/influencer/privado.png`) && !names.includes(`${USER2}/criativos/b.png`), "cliente NÃO lê arquivos de outros");
  await db.query("insert into storage.objects (bucket_id, name) values ('page-assets', $1)", [`${USER}/paginas/assets/x.png`]);
  ok(true, "cliente sobe imagem de página na própria pasta");
  await expectError("insert into storage.objects (bucket_id, name) values ('page-assets', $1)", [`${USER2}/paginas/assets/x.png`], /row-level security/, "cliente NÃO sobe imagem na pasta de outro");
});
await asUser(ADMIN, async () => {
  ok((await db.query("select count(*)::int as n from storage.objects where bucket_id = 'generations'")).rows[0].n === 4, "admin lê os arquivos de todos");
});

// --- Fase D (0014): marca nova nos padrões de fábrica ---
const brand = (await db.query("select primary_color, accent_color, font_display from branding")).rows[0];
ok(brand.primary_color === "#0071e3" && brand.accent_color === "#0071e3" && brand.font_display === "Inter", "marca de fábrica (0023): azul de ação e fonte do sistema");
// Só o que estava no padrão de fábrica muda: uma marca personalizada pelo admin não é tocada
await db.exec("update branding set primary_color = '#123456', font_display = 'Sora'");
await db.exec(readFileSync(`${root}/supabase/migrations/0023_marca_apple.sql`, "utf8"));
const custom = (await db.query("select primary_color, font_display from branding")).rows[0];
ok(custom.primary_color === "#123456" && custom.font_display === "Sora", "0023 não apaga a marca personalizada pelo admin");
await db.exec("update branding set primary_color = '#0071e3', font_display = 'Inter'");

// --- F1 (0015): radar de ofertas ---
const pro = (await db.query("select price_cents, radar, monthly_credits from plans where id = 'pro'")).rows[0];
ok(pro?.price_cents === 19700 && pro.radar === true && pro.monthly_credits === 300, "plano Pro: R$ 197, 300 créditos, com radar");
const LINK = "https://www.facebook.com/ads/library/?id=1";
await asUser(ADMIN, async () => {
  const runId = (await db.query("insert into mining_runs (file_name, rows_count) values ('snap.csv', 4) returning id")).rows[0].id;
  await db.query(`insert into mining_snapshots (run_id, data, oferta, anunciante, page_id, nicho, anuncios_ativos, link_ad_library) values
    ($1, '2026-11-05', 'Guia X', 'Página Y', '123', 'ansiedade', 40, $2),
    ($1, '2026-11-05', 'Sumida', 'Página Z', '456', 'fé', 12, $2),
    ($1, '2026-11-09', 'Guia X', 'Página Y', '123', 'ansiedade', 58, $2),
    ($1, '2026-11-09', 'Nova', 'Página W', '789', 'dieta', 7, $2)`, [runId, LINK]);
  // Subir de novo a mesma data e oferta substitui a linha
  await db.query(`insert into mining_snapshots (run_id, data, oferta, anunciante, page_id, anuncios_ativos, link_ad_library)
    values ($1, '2026-11-09', ' guia x ', 'Página Y', '123', 60, $2)
    on conflict (data, offer_key) do update set anuncios_ativos = excluded.anuncios_ativos`, [runId, LINK]);
  ok((await db.query("select count(*)::int as n from mining_snapshots")).rows[0].n === 4, "upsert pela data + chave não duplica a linha");
  await expectError("insert into mining_snapshots (data, oferta, anunciante, page_id, anuncios_ativos, link_ad_library) values ('2026-11-09', 'X', 'Y', '1', 1, 'https://evil.com/x')", [], /check constraint/, "link fora da Biblioteca de Anúncios é recusado");
});
await db.query("select admin_set_plan($1, 'free')", [USER]);
await asUser(USER, async () => {
  ok((await db.query("select * from mining_snapshots")).rows.length === 0, "plano Teste NÃO vê o radar");
  ok((await db.query("select * from radar_offers")).rows.length === 0, "plano Teste NÃO vê a view do radar");
  ok(!!(await db.query("select last_date from radar_status()")).rows[0].last_date, "plano Teste vê a data da última atualização");
  await expectError("insert into mining_snapshots (data, oferta, anunciante, page_id, anuncios_ativos, link_ad_library) values ('2026-11-09', 'X', 'Y', '1', 1, $1)", [LINK], /row-level security/, "cliente NÃO grava no radar");
  await expectError("insert into mining_runs (file_name) values ('x')", [], /row-level security/, "cliente NÃO cria mineração");
});
// 0024: o plano principal (Premium) tem o radar inteiro
const premiumPlan = (await db.query("select radar, description from plans where id = 'premium'")).rows[0];
ok(premiumPlan.radar === true && premiumPlan.description.includes("radar"), "Premium com o radar inteiro (0024)");
await db.query("select admin_set_plan($1, 'premium')", [USER]);
await asUser(USER, async () => {
  ok((await db.query("select * from mining_snapshots")).rows.length === 4, "Premium vê o radar inteiro (0024)");
  ok((await db.query("select * from radar_offers")).rows.length > 0, "Premium vê a view do radar (0024)");
});
// 0025: o Básico também tem o radar inteiro
const basicoPlan = (await db.query("select radar, description from plans where id = 'basico'")).rows[0];
ok(basicoPlan.radar === true && basicoPlan.description.includes("radar"), "Básico com o radar inteiro (0025)");
await db.query("select admin_set_plan($1, 'basico')", [USER]);
await asUser(USER, async () => {
  ok((await db.query("select * from mining_snapshots")).rows.length === 4, "Básico vê o radar inteiro (0025)");
});
// Plano mexido pelo admin não é tocado
await db.exec("update plans set radar = false, description = 'meu texto' where id = 'premium'");
await db.exec(readFileSync(`${root}/supabase/migrations/0024_radar_no_premium.sql`, "utf8"));
const touched = (await db.query("select radar, description from plans where id = 'premium'")).rows[0];
ok(touched.radar === true && touched.description === "meu texto", "0024 liga o radar mas não troca a descrição escrita pelo admin");
await db.query("select admin_set_plan($1, 'pro')", [USER]);
await asUser(USER, async () => {
  const offers = Object.fromEntries((await db.query("select * from radar_offers")).rows.map((r) => [r.oferta.trim().toLowerCase(), r]));
  ok(offers["guia x"]?.variacao === 20 && Number(offers["guia x"]?.variacao_pct) === 50, "view calcula a variação (40 → 60 = +20, +50%)");
  ok(offers["nova"]?.nova === true && offers["nova"]?.variacao === null, "oferta que entrou na última mineração vem marcada como nova");
  ok(offers["sumida"]?.sumiu === true, "oferta que não apareceu na última mineração vem marcada como sumida");
});
await db.query("update profiles set status = 'blocked' where id = $1", [USER]);
await asUser(USER, async () => {
  ok((await db.query("select * from mining_snapshots")).rows.length === 0, "cliente bloqueado NÃO vê o radar");
});
await db.query("update profiles set status = 'active' where id = $1", [USER]);

// --- F2 (0016): ofertas e histórico de fases ---
let offerId;
await asUser(USER, async () => {
  const o = (await db.query(`insert into offers (user_id, nome, origem, radar_ref) values ($1, 'Guia X', 'radar', '{"oferta":"Guia X"}') returning *`, [USER])).rows[0];
  offerId = o.id;
  ok(o.fase === "analise", "oferta do radar começa na análise");
  const z = (await db.query("insert into offers (user_id, nome) values ($1, 'Do zero') returning fase", [USER])).rows[0];
  ok(z.fase === "modelagem", "oferta do zero começa na modelagem");
  await expectError("insert into offers (user_id, nome) values ($1, 'Alheia')", [USER2], /row-level security/, "cliente NÃO cria oferta em nome de outro");
  await expectError("update offers set fase = 'decisao' where id = $1", [offerId], /permission denied/, "cliente NÃO muda a fase direto (sem histórico)");
  await db.query(`update offers set dna = '{"avatar":"mães"}', updated_at = now() where id = $1`, [offerId]);
  ok((await db.query("select dna->>'avatar' as a from offers where id = $1", [offerId])).rows[0].a === "mães", "cliente edita o DNA da própria oferta");
  const moved = (await db.query(`select * from move_offer_phase($1, 'modelagem', 'G1', '[{"id":"evidencia","ok":true}]', 'tem 58 anúncios')`, [offerId])).rows[0];
  ok(moved.fase === "modelagem", "move_offer_phase muda a fase");
  const ev = (await db.query("select de, para, portao, checklist from offer_events where offer_id = $1", [offerId])).rows;
  ok(ev.length === 1 && ev[0].de === "analise" && ev[0].portao === "G1" && ev[0].checklist[0].ok === true, "a passagem fica no histórico com o checklist do portão");
  await expectError("select move_offer_phase($1, 'modelagem', null, '[]', '')", [offerId], /SAME_PHASE/, "não move para a mesma fase");
  await expectError("select move_offer_phase($1, 'lixo', null, '[]', '')", [offerId], /BAD_PHASE/, "fase inválida é recusada");
  await expectError("insert into offer_events (offer_id, user_id, para) values ($1, $2, 'decisao')", [offerId, USER], /permission denied/, "cliente NÃO grava histórico direto");
  await expectError("delete from offers where id = $1", [offerId], /permission denied/, "oferta não é apagada (só arquivada)");
});
await asUser(USER2, async () => {
  ok((await db.query("select id from offers")).rows.length === 0, "cliente NÃO vê ofertas de outro");
  await expectError("select move_offer_phase($1, 'criacao', null, '[]', '')", [offerId], /OFFER_NOT_FOUND/, "cliente NÃO move oferta de outro");
});
await asUser(USER, async () => {
  await db.query("update offers set archived_at = now() where id = $1", [offerId]);
  await expectError("select move_offer_phase($1, 'criacao', null, '[]', '')", [offerId], /OFFER_ARCHIVED/, "oferta arquivada não muda de fase");
});
await asUser(ADMIN, async () => {
  ok((await db.query("select count(*)::int as n from offers")).rows[0].n === 2, "admin vê as ofertas dos clientes");
});

// --- F3 a F6 (0017 a 0020): hipóteses, conhecimento, ações de IA, resultados, decisões, aprendizado ---
const actions = (await db.query("select id, kind, credit_cost from tools where kind = 'action' order by sort")).rows;
ok(actions.map((a) => a.id).join() === "analise,modelagem,consultor" && actions.every((a) => a.credit_cost === 1), "ações de IA (análise, modelagem, consultor) a 1 crédito, fora da lista de ferramentas");
const planTools = Object.fromEntries((await db.query("select id, tools from plans")).rows.map((p) => [p.id, p.tools]));
ok(planTools.basico.includes("analise") && !planTools.basico.includes("consultor") && planTools.premium.includes("consultor") && planTools.pro.includes("consultor"), "fluxo da oferta no Básico; consultor do Premium para cima");
ok(!planTools.free.includes("analise"), "plano Teste não inclui as ações de IA");

let o2;
await asUser(USER, async () => {
  o2 = (await db.query("insert into offers (user_id, nome) values ($1, 'Oferta F3') returning id", [USER])).rows[0].id;
  await db.query("insert into hypotheses (offer_id, user_id, angulo, hipotese) values ($1, $2, 'medo', 'gancho de medo dá CTR > 1%')", [o2, USER]);
  ok((await db.query("select count(*)::int as n from hypotheses where offer_id = $1", [o2])).rows[0].n === 1, "cliente registra a hipótese de um criativo da própria oferta");
  await db.query("update hypotheses set status = 'refutada' where offer_id = $1", [o2]);
  ok((await db.query("select status from hypotheses where offer_id = $1", [o2])).rows[0].status === "refutada", "cliente marca a hipótese como refutada");
  ok((await db.query("select * from knowledge_docs")).rows.length === 0, "cliente NÃO lê a base de conhecimento (prompts)");
});
await asUser(USER2, async () => {
  await expectError("insert into hypotheses (offer_id, user_id, hipotese) values ($1, $2, 'x')", [o2, USER2], /row-level security/, "cliente NÃO cria hipótese na oferta de outro");
});
await asUser(ADMIN, async () => {
  ok((await db.query("select count(*)::int as n from knowledge_docs where ativo")).rows[0].n === 3, "admin lê a base de conhecimento (3 textos iniciais)");
});

let exp;
await asUser(USER, async () => {
  exp = (await db.query("insert into experiments (offer_id, user_id, nome, orcamento) values ($1, $2, 'Teste 1', 300) returning id", [o2, USER])).rows[0].id;
  const ins = `insert into experiment_metrics (experiment_id, user_id, data, fonte, anuncio, gasto, cliques, vendas, receita) values ($1, $2, '2026-11-05', 'gerenciador', 'AD1', $3, 100, 2, 50)
    on conflict (experiment_id, fonte, data, anuncio) do update set gasto = excluded.gasto`;
  await db.query(ins, [exp, USER, 40]);
  await db.query(ins, [exp, USER, 45]);
  const m = (await db.query("select count(*)::int as n, sum(gasto)::float as g from experiment_metrics where experiment_id = $1", [exp])).rows[0];
  ok(m.n === 1 && m.g === 45, "subir o mesmo relatório substitui a linha (não soma duas vezes)");
  await db.query("insert into decisions (offer_id, experiment_id, user_id, decisao, motivo, confianca) values ($1, $2, $3, 'continuar', 'CPA dentro do alvo', 60)", [o2, exp, USER]);
  await expectError("insert into decisions (offer_id, user_id, decisao, origem) values ($1, $2, 'escalar', 'consultor')", [o2, USER], /row-level security/, "cliente NÃO grava decisão como se fosse do consultor");
  await db.query(`update offers set prelaunch = '{"checkout":{"ok":true}}' where id = $1`, [o2]);
  ok((await db.query("select prelaunch->'checkout'->>'ok' as v from offers where id = $1", [o2])).rows[0].v === "true", "cliente salva o checklist do pré-lançamento");
});
await asUser(USER2, async () => {
  await expectError("insert into experiment_metrics (experiment_id, user_id, data, fonte) values ($1, $2, '2026-11-05', 'utmify')", [exp, USER2], /row-level security/, "cliente NÃO sobe métricas no teste de outro");
  ok((await db.query("select * from decisions")).rows.length === 0, "cliente NÃO vê decisões de outro");
});

await asUser(USER, async () => {
  await db.query("insert into postmortems (offer_id, user_id, resumo, licoes) values ($1, $2, 'Morreu no CPA', 'Gancho de medo não converte em mães')", [o2, USER]);
  await expectError("insert into postmortems (offer_id, user_id) values ($1, $2)", [o2, USER], /duplicate key|unique/, "um pós-mortem por oferta");
  await db.query("insert into patterns (user_id, tipo, texto, offer_id) values ($1, 'fracasso', 'Gancho de medo não converte em mães', $2)", [USER, o2]);
  await expectError("insert into patterns (user_id, tipo, texto) values (null, 'vitoria', 'Padrão global falso')", [], /row-level security/, "cliente NÃO cria padrão global");
});
await asUser(ADMIN, async () => {
  await db.query("insert into patterns (user_id, tipo, texto) values (null, 'vitoria', 'Bump de 30 a 50% do preço converte melhor')");
});
await asUser(USER, async () => {
  const pats = (await db.query("select tipo, user_id from patterns")).rows;
  ok(pats.length === 2 && pats.some((p) => p.user_id === null), "cliente vê os próprios padrões e os globais");
});
await asUser(USER2, async () => {
  ok((await db.query("select * from patterns")).rows.length === 1, "cliente NÃO vê padrões de outro (só o global)");
});

// --- F7 (0021): Stripe, plano anual pré-pago e consentimento de rosto ---
await asUser(USER, async () => {
  await db.query("update profiles set plan_paid_until = now() + interval '10 years', stripe_customer_id = 'cus_hack', face_consent_at = now() where id = $1", [USER]);
  const me = (await db.query("select plan_paid_until, stripe_customer_id, face_consent_at from profiles where id = $1", [USER])).rows[0];
  ok(me.plan_paid_until === null && me.stripe_customer_id === null && me.face_consent_at !== null, "cliente registra o consentimento de rosto, mas NÃO mexe na validade do plano nem no cliente Stripe");
  await expectError("select grant_prepaid_plan($1, 12)", [USER], /permission denied/, "cliente NÃO se dá plano anual");
});
await db.query("select admin_set_plan($1, 'pro')", [USER2]);
const until = (await db.query("select grant_prepaid_plan($1, 12) as u", [USER2])).rows[0].u;
ok(new Date(until).getTime() - Date.now() > 360 * 86400000, "plano anual vale por 12 meses");
await db.query("update profiles set credits = 0, prepaid_renewed_at = now() - interval '31 days' where id = $1", [USER2]);
let rp = (await db.query("select * from renew_prepaid_plans()")).rows[0];
ok(rp.renewed === 1 && (await db.query("select credits from profiles where id = $1", [USER2])).rows[0].credits === 340, "renovação diária repõe os créditos do mês do plano pré-pago (300 do Pro + 40 das ferramentas avulsas)");
rp = (await db.query("select * from renew_prepaid_plans()")).rows[0];
ok(rp.renewed === 0, "não repõe de novo antes de 30 dias");
await db.query("update profiles set plan_paid_until = now() - interval '1 day' where id = $1", [USER2]);
rp = (await db.query("select * from renew_prepaid_plans()")).rows[0];
const after = (await db.query("select plan_id, plan_paid_until from profiles where id = $1", [USER2])).rows[0];
ok(rp.expired === 1 && after.plan_id === "free" && after.plan_paid_until === null, "plano pré-pago vencido volta para o Teste");

// --- Entrada "Lança Radar" (0026) e cancelar em 1 clique (0027) ---
const USER3 = "00000000-0000-0000-0000-000000000004";
await db.query("insert into auth.users (id, email) values ($1, 'radar@x.com')", [USER3]);
const radarPlan = (await db.query("select * from plans where id = 'radar'")).rows[0];
ok(radarPlan?.price_cents === 4700 && radarPlan.annual_price_cents === 39700 && radarPlan.radar && radarPlan.credits_unlock && radarPlan.tools.join() === "editor" && radarPlan.active, "Lança Radar: R$ 47 ou R$ 397/ano, com radar; só o Editor de Vídeo (sem crédito) vem liberado");
const legacy = (await db.query("select id, active from plans where id in ('basico', 'premium')")).rows;
ok(legacy.length === 2 && legacy.every((x) => !x.active), "Básico e Premium saem da venda (legado)");
const proPlan = (await db.query("select name, price_cents, monthly_credits, description from plans where id = 'pro'")).rows[0];
ok(proPlan.name === "Lança Pro" && proPlan.price_cents === 19700 && proPlan.monthly_credits === 300 && proPlan.description.includes("sem cadeado"), "Lança Pro: R$ 197, 300 créditos, texto do briefing");
ok((await db.query("select count(*)::int as n from credit_packs where credits = 20 and price_cents = 2700")).rows[0].n === 1, "pacote de 20 créditos por R$ 27 (downsell)");
await db.query("select admin_set_plan($1, 'radar')", [USER3]);
await db.query("update profiles set credits = 0 where id = $1", [USER3]);
const st = async (tool) => (await db.query("select status from tool_access($1, $2)", [USER3, tool])).rows[0].status;
ok(await st("criativos") === "trial", "Radar: ferramenta começa com 1 uso grátis");
await db.query("select * from start_generation($1, 'criativos', 'grátis', 'image')", [USER3]);
ok(await st("criativos") === "locked", "Radar: depois do uso grátis, cadeado");
await expectError("select * from start_generation($1, 'criativos', 'segunda', 'image')", [USER3], /TOOL_LOCKED/, "Radar: segunda geração na mesma ferramenta é recusada");
await db.query("update profiles set credits = 20 where id = $1", [USER3]);
ok(await st("criativos") === "full", "Radar com créditos avulsos: a ferramenta volta a funcionar");
const paid = (await db.query("select * from start_generation($1, 'criativos', 'com crédito', 'image')", [USER3])).rows[0];
ok(paid.mode === "tool" && paid.credits_spent === 1 && (await db.query("select credits from profiles where id = $1", [USER3])).rows[0].credits === 19, "Radar com créditos: cobra 1 crédito por uso");
await asUser(USER3, async () => {
  await db.query("update profiles set plan_cancel_at = now() + interval '10 years' where id = $1", [USER3]);
  ok((await db.query("select plan_cancel_at from profiles where id = $1", [USER3])).rows[0].plan_cancel_at === null, "cliente NÃO mexe na data de fim do acesso (0027)");
});

// --- Uso grátis atômico (0029): o perfil é travado antes de contar o uso grátis, e o uso vira evento ---
ok((await db.query("select count(*)::int as n from events where user_id = $1 and name = 'tool_free_use_consumed' and props->>'tool' = 'criativos'", [USER3])).rows[0].n === 1, "uso grátis registra tool_free_use_consumed (1 vez)");
const fnSrc = (await db.query("select prosrc from pg_proc where proname = 'start_generation'")).rows[0].prosrc;
ok(fnSrc.indexOf("for update") < fnSrc.indexOf("tool_access("), "start_generation trava o perfil ANTES de contar o uso grátis (sem corrida no clique duplo)");

// --- Order bump (0030): kit com as ofertas que mais subiram na última mineração ---
await db.query("insert into payment_products (provider, external_product_id, label, grant_type) values ('stripe', 'price_kit', 'Kit', 'kit')");
ok(true, "Pagamentos aceita o tipo kit (order bump)");
const live = (await db.query("select count(*)::int as n from radar_offers where not sumiu")).rows[0].n;
const kit1 = (await db.query("select grant_offer_kit($1) as n", [USER3])).rows[0].n;
ok(kit1 === Math.min(3, live) && kit1 > 0, "kit cria até 3 ofertas do radar na conta do cliente");
const kitOffers = (await db.query("select origem, fase, radar_ref from offers where user_id = $1", [USER3])).rows;
ok(kitOffers.every((o) => o.origem === "radar" && o.fase === "analise" && o.radar_ref.kit === true), "ofertas do kit nascem do radar, na fase Análise");
ok((await db.query("select grant_offer_kit($1) as n", [USER3])).rows[0].n === Math.max(0, Math.min(3, live - kit1)), "kit não repete oferta que o cliente já tem");
await asUser(USER3, async () => { await expectError("select grant_offer_kit($1)", [USER3], /permission denied/, "cliente NÃO se dá o kit"); });

// --- Radar completo (0031): link do anúncio, site de destino e Minha lista ---
await asUser(ADMIN, async () => {
  await db.query("update mining_snapshots set link_anuncio = 'https://www.facebook.com/ads/library/?id=99', url_destino = 'https://guia.exemplo.com/oferta' where oferta = 'Guia X'");
  ok(true, "mineração aceita o link do anúncio e o site de destino");
  await expectError("update mining_snapshots set link_anuncio = 'https://evil.com/x' where oferta = 'Guia X'", [], /check constraint/, "link do anúncio fora da Biblioteca é recusado");
  await expectError("update mining_snapshots set url_destino = 'javascript:alert(1)' where oferta = 'Guia X'", [], /check constraint/, "destino que não é http(s) é recusado");
});
await asUser(USER3, async () => {
  await db.query("insert into radar_watch (user_id, offer_key, status, nota) values ($1, '123:guia x', 'testando', 'subindo forte')", [USER3]);
  ok((await db.query("select * from radar_watch")).rows.length === 1, "cliente salva oferta na Minha lista");
  await expectError("insert into radar_watch (user_id, offer_key) values ($1, '123:outra')", [USER], /row-level security/, "cliente NÃO salva na lista de outro");
  await expectError("update radar_watch set status = 'ganhando' where offer_key = '123:guia x'", [], /check constraint/, "status fora da lista é recusado");
});
await asUser(USER, async () => {
  ok((await db.query("select * from radar_watch")).rows.length === 0, "cliente NÃO vê a lista de outro");
});

// --- Nichos de interesse (0032) ---
await asUser(USER3, async () => {
  await db.query("update profiles set nichos_interesse = '{ansiedade,emagrecimento}' where id = $1", [USER3]);
  ok((await db.query("select nichos_interesse from profiles where id = $1", [USER3])).rows[0].nichos_interesse.length === 2, "cliente escolhe os próprios nichos de interesse");
  await expectError(`update profiles set nichos_interesse = '{${Array.from({ length: 21 }, (_, i) => "n" + i).join(",")}}' where id = $1`, [USER3], /check constraint/, "no máximo 20 nichos");
});

// --- Medição (0028): eventos de produto e origem do cadastro ---
const USER4 = "00000000-0000-0000-0000-000000000005";
await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'ads@x.com', $2)`, [USER4, JSON.stringify({ full_name: "Ads", heard_from: "Hackeado", attribution: { utm_source: "meta", utm_campaign: "radar-47", fbclid: "abc", evil: "x", utm_term: 5 } })]);
const origin = (await db.query("select heard_from, attribution from profiles where id = $1", [USER4])).rows[0];
ok(origin.heard_from === "Outro" && origin.attribution.utm_source === "meta" && origin.attribution.fbclid === "abc" && !("evil" in origin.attribution) && !("utm_term" in origin.attribution), "cadastro guarda UTM/fbclid limpos e a origem só da lista");
await asUser(USER4, async () => {
  await db.query("insert into events (user_id, name, props) values ($1, 'radar_offer_started', '{\"x\":1}')", [USER4]);
  ok(true, "cliente grava o próprio evento");
  await expectError("insert into events (user_id, name) values ($1, 'upgrade_clicked')", [USER], /row-level security/, "cliente NÃO grava evento em nome de outro");
  await expectError("insert into events (user_id, name) values ($1, 'Nome Ruim!')", [USER4], /check constraint/, "nome de evento fora do padrão é recusado");
  ok((await db.query("select * from events")).rows.length === 0, "cliente NÃO lê eventos (nem os próprios)");
  await db.query("update profiles set heard_from = 'Anúncio', attribution = '{}' where id = $1", [USER4]);
  const o2 = (await db.query("select heard_from, attribution from profiles where id = $1", [USER4])).rows[0];
  ok(o2.heard_from === "Outro" && o2.attribution.utm_source === "meta", "cliente NÃO reescreve a própria origem");
});
await asUser(ADMIN, async () => {
  ok((await db.query("select * from events where name = 'radar_offer_started'")).rows.length === 1, "admin lê os eventos");
});

console.log(failures ? `\n${failures} FALHA(S)` : "\nTudo certo");
process.exit(failures ? 1 : 0);
