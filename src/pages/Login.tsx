import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { backend } from "../lib/backend";
import { useApp } from "../state/appContext";
import { errorMessage } from "../lib/utils";
import { PHASES } from "../lib/offerMethod";
import { Button, Field, Input } from "../components/ui";
import { Logo } from "../components/Logo";

type Mode = "login" | "signup" | "reset";

// O lado esquerdo mostra o método (as fases e os portões), não promessas: é o que diferencia o produto.
function MethodPanel() {
  const { branding } = useApp();
  return (
    <div className="relative hidden flex-col justify-between overflow-hidden bg-[#0e0e0c] p-12 text-[#f1efe9] lg:flex">
      <Logo className="[&_span]:text-[#f1efe9]" />
      <div>
        <p className="font-mono text-xs text-[#9b978d]">Do radar à decisão de escalar</p>
        <h2 className="mt-3 max-w-md font-display text-4xl leading-tight font-bold">{branding.tagline}</h2>
        <ol className="mt-10 space-y-0">
          {PHASES.map((p, i) => (
            <li key={p.id} className="relative flex gap-4 pb-5 last:pb-0">
              {i < PHASES.length - 1 && <span className="absolute top-3 left-[5px] h-full w-px bg-[#3b3a35]" aria-hidden="true" />}
              <span className={i === 0 ? "relative mt-1.5 size-[11px] shrink-0 bg-primary" : "relative mt-1.5 size-[11px] shrink-0 border border-[#5d5950] bg-[#0e0e0c]"} aria-hidden="true" />
              <div>
                <p className="text-sm font-medium">{p.label}</p>
                <p className="text-sm text-[#9b978d]">{p.what}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="font-mono text-xs text-[#5d5950]">© {new Date().getFullYear()} {branding.app_name}</p>
    </div>
  );
}

export default function Login() {
  const { user, ready } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  if (ready && user) return <Navigate to={(location.state as { from?: string })?.from ?? "/"} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "signup" && !accepted) {
      toast.error("Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "login") {
        await backend.signIn(email, password);
        navigate("/");
      } else if (mode === "signup") {
        await backend.signUp(name, email, password);
        if (backend.mode === "supabase") toast.success("Conta criada. Se pedirmos confirmação, confira seu e-mail.");
        navigate("/");
      } else {
        await backend.resetPassword(email);
        toast.success("Enviamos um link para redefinir a senha.");
        setMode("login");
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const titles: Record<Mode, string> = {
    login: "Entrar",
    signup: "Criar conta",
    reset: "Recuperar senha",
  };

  return (
    <div className="grid min-h-full bg-bg lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <MethodPanel />

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <h1 className="font-display text-3xl font-bold">{titles[mode]}</h1>
          <p className="mt-2 text-sm text-muted">
            {mode === "login" && "Suas ofertas, o radar e as ferramentas estão aqui."}
            {mode === "signup" && (backend.mode === "demo" ? "Modo demonstração: a primeira conta criada vira administradora." : "Leva menos de um minuto.")}
            {mode === "reset" && "Informe seu e-mail e enviamos um link para criar uma senha nova."}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            {mode === "signup" && (
              <Field label="Nome">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" autoComplete="name" required />
              </Field>
            )}
            <Field label="E-mail">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" autoComplete="email" required />
            </Field>
            {mode !== "reset" && (
              <Field label="Senha">
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  minLength={6}
                  required
                />
              </Field>
            )}
            {mode === "login" && (
              <button type="button" onClick={() => setMode("reset")} className="text-sm text-muted hover:text-fg">
                Esqueci minha senha
              </button>
            )}
            {mode === "signup" && (
              <label className="flex items-start gap-2.5 text-sm text-muted">
                <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" required />
                <span>
                  Li e aceito os <Link to="/termos" target="_blank" className="text-fg underline underline-offset-2">Termos de Uso</Link> e a{" "}
                  <Link to="/privacidade" target="_blank" className="text-fg underline underline-offset-2">Política de Privacidade</Link>.
                </span>
              </label>
            )}
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {mode === "login" ? "Entrar" : mode === "signup" ? "Criar conta" : "Enviar link"}
            </Button>
          </form>

          <p className="mt-6 border-t border-line pt-6 text-sm text-muted">
            {mode === "login" ? (
              <>Ainda não tem conta? <button onClick={() => setMode("signup")} className="font-medium text-fg underline-offset-4 hover:underline">Criar conta</button></>
            ) : (
              <>Já tem conta? <button onClick={() => setMode("login")} className="font-medium text-fg underline-offset-4 hover:underline">Entrar</button></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
