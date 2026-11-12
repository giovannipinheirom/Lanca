import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Check, ShieldCheck } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { PLAN_COPY, PLAN_RADAR, PRICING } from "../lib/pricing";
import { metaCookies, pixel, trackEvent } from "../lib/track";
import { cn, errorMessage } from "../lib/utils";
import { Button, Spinner, Tabs } from "../components/ui";
import { BrandMark } from "../components/Logo";

// Checkout de resposta direta (briefing de 12/11/2026, §3): /assinar escolhe mensal ou anual e o order bump, e
// abre o pagamento no Stripe; /obrigado registra a compra (Pixel, mesmo event_id do servidor) e oferece o upsell de
// 1 clique para o Pro e, se recusar, o downsell de 20 créditos. Sempre no tema claro, como a landing.

const brl = (cents: number) => `R$ ${(cents / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;

function useLightPage(title: string) {
  const { branding } = useApp();
  useEffect(() => { document.title = `${title} — ${branding.app_name}`; }, [title, branding.app_name]);
  useEffect(() => {
    const root = document.documentElement;
    const had = root.classList.contains("dark");
    root.classList.remove("dark");
    return () => { if (had) root.classList.add("dark"); };
  }, []);
}

function Frame({ children }: { children: ReactNode }) {
  const { branding } = useApp();
  return (
    <div className="relative min-h-screen bg-bg text-fg" data-scroll-root>
      <header className="glass hairline-b sticky top-0 z-10">
        <div className="mx-auto flex h-12 max-w-[1024px] items-center px-4 sm:px-6">
          <Link to="/oferta" className="flex items-center gap-2"><BrandMark className="size-6" /><span className="font-display text-xl font-bold">{branding.app_name}</span></Link>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6 md:py-16">{children}</main>
    </div>
  );
}

export function CheckoutPage() {
  useLightPage("Assinar");
  const { plans } = useApp();
  const radar = plans.find((p) => p.id === PLAN_RADAR && p.active);
  const monthly = radar?.price_cents ?? PRICING.radar.monthly_cents;
  const annual = radar?.annual_price_cents ?? PRICING.radar.annual_cents;
  const [interval, setInterval] = useState<"month" | "year">("month");
  const [bump, setBump] = useState(false);
  const [busy, setBusy] = useState(false);
  const name = radar?.name ?? PRICING.radar.name;
  const price = interval === "month" ? monthly : annual;

  async function pay() {
    setBusy(true);
    try {
      // Atalho do briefing: com VITE_CHECKOUT=link, a venda vai pelo link da plataforma (Kiwify, Cakto...)
      if (import.meta.env.VITE_CHECKOUT === "link" && radar?.checkout_url) { window.location.assign(radar.checkout_url); return; }
      pixel("InitiateCheckout", { value: (price + (bump ? PRICING.order_bump_kit.price_cents : 0)) / 100, currency: "BRL", content_name: name });
      const { url } = await backend.startCheckout({ interval, bump, ...metaCookies(), source_url: window.location.href });
      window.location.assign(url);
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Frame>
      <h1 className="font-display text-4xl font-bold">{name}</h1>
      <p className="mt-2 text-base text-muted">{radar?.description ?? PLAN_COPY.radar}</p>

      <Tabs<"month" | "year">
        className="mt-8"
        value={interval}
        onChange={setInterval}
        items={[{ value: "month", label: `Mensal · ${brl(monthly)}` }, { value: "year", label: `Anual · ${brl(annual)}` }]}
      />
      <p className="mt-3 text-sm text-muted">
        {interval === "month"
          ? `${PRICING.radar.trial_days} dias grátis, depois ${brl(monthly)} por mês no cartão. Cancela em 1 clique.`
          : `Pagamento único de ${brl(annual)} por 12 meses, economia de ${brl(monthly * 12 - annual)}.`}
      </p>

      {/* Order bump: opcional, desmarcado */}
      <label className={cn("mt-8 flex cursor-pointer gap-4 rounded-[18px] bg-surface p-5 ring-1 transition-colors", bump ? "ring-primary" : "ring-line")}>
        <input type="checkbox" checked={bump} onChange={(e) => setBump(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[var(--primary)]" />
        <span>
          <span className="block font-medium">Sim, quero o {PRICING.order_bump_kit.name.toLowerCase()} por {brl(PRICING.order_bump_kit.price_cents)}</span>
          <span className="mt-1 block text-sm text-muted">As 3 ofertas que mais subiram na última mineração já entram na sua conta, com a referência do radar, prontas para a análise. Pagamento único.</span>
        </span>
      </label>

      <Button size="lg" className="mt-8 h-12 w-full" loading={busy} onClick={pay}>
        {interval === "month" ? `Começar os ${PRICING.radar.trial_days} dias grátis` : `Pagar ${brl(annual + (bump ? PRICING.order_bump_kit.price_cents : 0))}`}
      </Button>
      <p className="mt-4 flex items-start gap-2 text-sm text-muted">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" /> Garantia incondicional de {PRICING.guarantee_days} dias. O pagamento é feito no Stripe; seus dados de cartão não passam pelo app.
      </p>
    </Frame>
  );
}

type Step = "upsell" | "downsell" | "done";

export function ThankYouPage() {
  useLightPage("Obrigado");
  const { user, refresh } = useApp();
  const [params] = useSearchParams();
  const sessionId = params.get("session_id") ?? "";
  const [info, setInfo] = useState<Awaited<ReturnType<typeof backend.checkoutSession>> | null>(null);
  const [step, setStep] = useState<Step>("upsell");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const fired = useRef(false);

  useEffect(() => {
    if (!sessionId) { setStep("done"); return; }
    backend.checkoutSession(sessionId).then((s) => {
      setInfo(s);
      // Anual não tem upgrade de 1 clique (não há assinatura mensal para trocar): vai direto ao downsell
      if (s.mode !== "subscription") setStep("downsell");
      // Medição: o mesmo event_id (id da sessão) que o servidor manda pela API de Conversões
      const key = `lanca-compra:${sessionId}`;
      let seen = false;
      try { seen = sessionStorage.getItem(key) === "1"; sessionStorage.setItem(key, "1"); } catch { /* sem armazenamento */ }
      if (!seen && !fired.current) {
        fired.current = true;
        if (s.trial) pixel("StartTrial", { value: 0, currency: "BRL" }, sessionId);
        else pixel("Purchase", { value: s.amount, currency: s.currency }, sessionId);
      }
    }).catch(() => setStep("done"));
  }, [sessionId]);

  async function upgrade() {
    setBusy(true);
    trackEvent("upgrade_clicked", { target: "pro", where: "obrigado" });
    try {
      await backend.upgradeToPro(sessionId || undefined);
      pixel("Purchase", { value: PRICING.pro.first_month_cents / 100, currency: "BRL", content_name: "pro-upsell" }, `${sessionId}-pro`);
      setResult("Pronto: você está no Pro.");
      if (user) await refresh();
      setStep("done");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function downsell() {
    setBusy(true);
    trackEvent("upgrade_clicked", { target: "creditos", where: "obrigado" });
    try {
      const r = await backend.buyDownsellCredits(sessionId || undefined);
      pixel("Purchase", { value: PRICING.credits_20.price_cents / 100, currency: "BRL", content_name: "creditos-downsell" }, `${sessionId}-creditos`);
      setResult(`Pronto: ${r.credits} créditos na sua conta.`);
      if (user) await refresh();
      setStep("done");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (sessionId && !info && step !== "done") return <Frame><div className="flex justify-center py-20"><Spinner /></div></Frame>;

  return (
    <Frame>
      <p className="flex items-center gap-2 text-base text-success"><Check className="size-5" /> {info?.trial ? "Seu teste grátis começou." : "Pagamento confirmado."}</p>
      {step === "upsell" && (
        <section className="mt-6">
          <h1 className="font-display text-4xl font-bold">Comece no Pro: 1º mês por {brl(PRICING.pro.first_month_cents)}</h1>
          <p className="mt-2 text-lg text-muted">Depois {brl(PRICING.pro.monthly_cents)} por mês. {PLAN_COPY.pro}</p>
          <p className="mt-2 text-sm text-muted">Sem digitar o cartão de novo: usamos o que você acabou de cadastrar.</p>
          <Button size="lg" className="mt-8 h-12 w-full" loading={busy} onClick={upgrade}>Sim, quero o Pro</Button>
          <button className="mt-4 w-full text-center text-sm text-muted hover:text-fg" onClick={() => { trackEvent("upsell_declined", {}); setStep("downsell"); }}>
            Não, obrigado, continuar com o Radar
          </button>
        </section>
      )}
      {step === "downsell" && (
        <section className="mt-6">
          <h1 className="font-display text-4xl font-bold">Ou leve {PRICING.credits_20.credits} créditos por {brl(PRICING.credits_20.price_cents)}</h1>
          <p className="mt-2 text-lg text-muted">Para usar as ferramentas de novo depois do uso grátis: 1 crédito = 1 criativo, 1 copy ou 1 página. Os créditos não expiram.</p>
          <Button size="lg" className="mt-8 h-12 w-full" loading={busy} onClick={downsell}>Quero os {PRICING.credits_20.credits} créditos</Button>
          <button className="mt-4 w-full text-center text-sm text-muted hover:text-fg" onClick={() => setStep("done")}>Não, obrigado</button>
        </section>
      )}
      {step === "done" && (
        <section className="mt-6">
          <h1 className="font-display text-4xl font-bold">{result || "Tudo certo."}</h1>
          <p className="mt-3 text-lg text-muted">
            {user ? "Seu plano já está na sua conta." : `Enviamos um convite para ${info?.email ?? "o seu e-mail"}: é por ele que você cria a senha e entra.`}
          </p>
          <Link to={user ? "/" : "/login"} className="mt-8 inline-flex h-12 w-full items-center justify-center rounded-full bg-primary text-base text-on-primary hover:brightness-110">
            {user ? "Ir para o Início" : "Entrar no app"}
          </Link>
        </section>
      )}
    </Frame>
  );
}
