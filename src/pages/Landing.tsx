import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Lock, Play, ShieldCheck, Sparkles, X, Zap } from "lucide-react";
import { useApp } from "../state/app";
import { backend } from "../lib/backend";
import { TOOL_META } from "../lib/catalog";
import { fillVars, withDefaults, type LandingContent } from "../lib/landing";
import { cn, embedUrl } from "../lib/utils";
import { Spinner } from "../components/ui";

// Link do botão: leva junto os parâmetros do anúncio (utm_*, src, sck, fbclid...) para o checkout
// atribuir a venda à campanha certa. Sem link configurado, o botão leva para o cadastro/login.
function ctaHref(url: string) {
  if (!url) return "/login";
  try {
    const u = new URL(url);
    new URLSearchParams(window.location.search).forEach((v, k) => {
      if (!u.searchParams.has(k)) u.searchParams.set(k, v);
    });
    return u.toString();
  } catch {
    return url;
  }
}

// Player da VSL: link (YouTube, Vimeo, Panda, iframe da VTurb) ou código de incorporação.
// Código colado roda num iframe isolado (sem acesso à sessão do app); se tiver um <iframe src>,
// usa direto esse endereço, que funciona melhor.
function VslPlayer({ vsl, vertical, isAdmin }: { vsl: string; vertical: boolean; isAdmin: boolean }) {
  const code = vsl.trim();
  const iframeSrc = code.startsWith("<") ? code.match(/<iframe[^>]+src=["']([^"']+)["']/i)?.[1] : code ? embedUrl(code) : null;
  const box = cn("relative mx-auto w-full overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-[color:var(--primary)]/20", vertical ? "aspect-[9/16] max-w-sm" : "aspect-video max-w-3xl");

  if (!code) {
    return (
      <div className={cn(box, "flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-white/5 to-white/[0.02] text-white/60")}>
        <span className="bg-brand flex size-16 items-center justify-center rounded-full text-white shadow-lg"><Play className="ml-1 size-7" /></span>
        <p className="px-6 text-center text-sm">{isAdmin ? "Cole o link da sua VSL em Administração > Landing page" : "Vídeo em breve"}</p>
      </div>
    );
  }
  if (iframeSrc) {
    return (
      <div className={box}>
        <iframe src={iframeSrc} title="Vídeo" className="absolute inset-0 h-full w-full" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowFullScreen />
      </div>
    );
  }
  const doc = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#000}</style></head><body>${code}</body></html>`;
  return (
    <div className={box}>
      <iframe srcDoc={doc} title="Vídeo" sandbox="allow-scripts allow-popups allow-presentation" className="absolute inset-0 h-full w-full" allow="autoplay; fullscreen" />
    </div>
  );
}

function Cta({ c, className }: { c: LandingContent; className?: string }) {
  const href = ctaHref(c.cta_url);
  const cls = cn(
    "bg-brand group inline-flex h-14 items-center justify-center gap-2 rounded-2xl px-8 text-base font-bold text-white shadow-xl shadow-[color:var(--primary)]/30 transition hover:brightness-110 sm:h-16 sm:text-lg",
    className,
  );
  const inner = <>{c.cta_label} <ArrowRight className="size-5 transition group-hover:translate-x-0.5" /></>;
  return href.startsWith("/") ? <Link to={href} className={cls}>{inner}</Link> : <a href={href} className={cls}>{inner}</a>;
}

// Landing page de vendas do sistema (/oferta). Abre sem login. Foco na VSL: headline, vídeo e botão
// logo de cara; depois dor, mecanismo único, ferramentas e o botão final com a garantia.
export default function Landing() {
  const { branding, tools, profile } = useApp();
  const [saved, setSaved] = useState<Partial<LandingContent> | null>(null);
  const isAdmin = profile?.role === "admin";

  useEffect(() => {
    backend.getLanding().then(setSaved).catch(() => setSaved({}));
  }, []);

  const c = useMemo(() => {
    const base = withDefaults(saved);
    const vars = { app: branding.app_name, mecanismo: base.mechanism_name };
    return {
      ...base,
      headline: fillVars(base.headline, vars),
      subheadline: fillVars(base.subheadline, vars),
      mechanism_text: fillVars(base.mechanism_text, vars),
      mechanism_title: fillVars(base.mechanism_title, vars),
      final_title: fillVars(base.final_title, vars),
    };
  }, [saved, branding.app_name]);

  // Botão (e o resto da página) aparecem depois de X segundos de vídeo, como nas VSLs. Admin vê tudo.
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (!saved) return;
    if (!c.cta_delay_seconds || c.cta_delay_seconds <= 0) { setRevealed(true); return; }
    const t = setTimeout(() => setRevealed(true), c.cta_delay_seconds * 1000);
    return () => clearTimeout(t);
  }, [saved, c.cta_delay_seconds]);
  const show = revealed || isAdmin;

  useEffect(() => {
    document.title = branding.app_name;
  }, [branding.app_name]);

  if (!saved) return <div className="flex h-screen items-center justify-center bg-[#07080d]"><Spinner /></div>;

  const live = tools.filter((t) => t.enabled && !t.coming_soon);

  return (
    <div className="relative h-screen overflow-y-auto bg-[#07080d] text-white antialiased" data-scroll-root>
      {/* Brilho da marca no topo */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[620px] bg-[radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--primary)_35%,transparent),transparent_65%)]" />

      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-2">
          {branding.logo_url
            ? <img src={branding.logo_url} alt={branding.app_name} className="h-8 w-auto" />
            : <span className="bg-brand flex size-8 items-center justify-center rounded-lg"><Sparkles className="size-4" /></span>}
          <span className="font-display text-lg font-bold">{branding.app_name}</span>
        </div>
        <Link to="/login" className="rounded-xl px-3 py-2 text-sm text-white/70 hover:bg-white/5 hover:text-white">Entrar</Link>
      </header>

      {isAdmin && c.cta_delay_seconds > 0 && !revealed && (
        <p className="relative mx-auto max-w-3xl px-4 text-center text-xs text-amber-300">Você é admin: está vendo tudo. Os visitantes veem o botão e o resto da página depois de {c.cta_delay_seconds} s.</p>
      )}

      {/* Headline + VSL + botão */}
      <section className="relative mx-auto max-w-5xl px-4 pt-6 pb-14 text-center sm:px-6 sm:pt-10">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-white/80 sm:text-sm">
          <Zap className="size-3.5 text-[color:var(--accent)]" /> {c.eyebrow}
        </p>
        <h1 className="mx-auto mt-5 max-w-4xl font-display text-3xl leading-[1.1] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">{c.headline}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-white/70 sm:text-lg">{c.subheadline}</p>
        <div className="mt-8"><VslPlayer vsl={c.vsl} vertical={c.vsl_vertical} isAdmin={isAdmin} /></div>
        {show && (
          <div className="mt-8 flex flex-col items-center gap-3">
            <Cta c={c} className="w-full max-w-md" />
            <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-white/50">
              <span className="flex items-center gap-1"><Lock className="size-3" /> Pagamento seguro</span>
              <span className="flex items-center gap-1"><Zap className="size-3" /> Acesso imediato</span>
              <span className="flex items-center gap-1"><ShieldCheck className="size-3" /> Garantia incondicional</span>
            </p>
          </div>
        )}
      </section>

      {show && (
        <>
          {/* Dor */}
          <section className="relative border-t border-white/5 bg-white/[0.02] px-4 py-16 sm:px-6">
            <div className="mx-auto max-w-3xl">
              <h2 className="text-center font-display text-2xl font-bold sm:text-4xl">{c.pain_title}</h2>
              <ul className="mt-8 space-y-3">
                {c.pains.filter((p) => p.trim()).map((p) => (
                  <li key={p} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-[#0c0e15] p-4 text-white/85">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-red-400"><X className="size-3.5" /></span>
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Mecanismo único */}
          <section className="relative px-4 py-16 sm:px-6">
            <div className="mx-auto max-w-4xl text-center">
              <p className="mx-auto inline-flex items-center gap-2 rounded-full bg-[color:var(--primary)]/15 px-4 py-1.5 text-xs font-semibold tracking-wider text-[color:var(--primary)] uppercase brightness-150">
                <Sparkles className="size-3.5" /> {c.mechanism_name}
              </p>
              <h2 className="mt-4 font-display text-2xl font-bold sm:text-4xl">{c.mechanism_title}</h2>
              <p className="mx-auto mt-4 max-w-2xl text-white/70 sm:text-lg">{c.mechanism_text}</p>
              <div className="mt-10 grid gap-4 text-left sm:grid-cols-3">
                {c.steps.filter((s) => s.title.trim()).map((s, i) => (
                  <div key={i} className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-transparent p-5">
                    <span className="bg-brand flex size-9 items-center justify-center rounded-xl font-display font-bold">{i + 1}</span>
                    <p className="mt-4 font-display text-lg font-semibold">{s.title}</p>
                    <p className="mt-1 text-sm text-white/65">{s.text}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Ferramentas */}
          {c.show_tools && live.length > 0 && (
            <section className="relative border-t border-white/5 bg-white/[0.02] px-4 py-16 sm:px-6">
              <div className="mx-auto max-w-5xl">
                <h2 className="text-center font-display text-2xl font-bold sm:text-4xl">{live.length} ferramentas de IA num lugar só</h2>
                <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
                  {live.map((t) => {
                    const meta = TOOL_META[t.id];
                    const Icon = meta.icon;
                    return (
                      <div key={t.id} className="rounded-2xl border border-white/10 bg-[#0c0e15] p-4">
                        <span className="flex size-9 items-center justify-center rounded-xl" style={{ background: meta.color }}><Icon className="size-4" /></span>
                        <p className="mt-3 font-display font-semibold">{t.name}</p>
                        <p className="mt-0.5 text-xs text-white/60 sm:text-sm">{t.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* Botão final + garantia */}
          <section className="relative px-4 py-20 text-center sm:px-6">
            <h2 className="mx-auto max-w-3xl font-display text-2xl font-bold sm:text-4xl">{c.final_title}</h2>
            <Cta c={c} className="mt-8 w-full max-w-md" />
            <div className="mx-auto mt-8 flex max-w-xl items-center gap-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5 text-left">
              <ShieldCheck className="size-10 shrink-0 text-emerald-400" />
              <p className="text-sm text-white/80">{c.guarantee}</p>
            </div>
          </section>
        </>
      )}

      <footer className="relative border-t border-white/5 px-4 py-8 text-center text-xs text-white/40">
        © {new Date().getFullYear()} {branding.app_name}. Todos os direitos reservados.
      </footer>
    </div>
  );
}
