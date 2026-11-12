import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { backend } from "../lib/backend";
import { useApp } from "../state/appContext";
import { errorMessage } from "../lib/utils";
import { Button, Field, Input, Select } from "../components/ui";
import { HEARD_FROM, storedAttribution } from "../lib/attribution";
import { BrandMark } from "../components/Logo";

type Mode = "login" | "signup" | "reset";

export default function Login() {
  const { user, ready, branding } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [heard, setHeard] = useState("");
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
        await backend.signUp(name, email, password, { heard_from: heard || undefined, attribution: storedAttribution() as Record<string, string> });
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

  // Tela de entrada no padrão da conta Apple: uma coluna centrada, ícone da marca, título e o formulário
  return (
    <div className="flex min-h-full flex-col bg-surface">
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[380px] text-center">
          {branding.logo_url ? (
            <img src={branding.logo_url} alt={branding.app_name} className="mx-auto size-16 rounded-[27%] object-contain" />
          ) : (
            <BrandMark className="mx-auto size-16" />
          )}
          <h1 className="reveal-mask mt-6 font-display text-3xl font-bold md:text-4xl">
            {mode === "login" ? `Entrar no ${branding.app_name}` : titles[mode]}
          </h1>
          <p className="reveal-mask-2 mt-2.5 text-base text-muted">
            {mode === "login" && "Suas ofertas, o radar e as ferramentas estão aqui."}
            {mode === "signup" && (backend.mode === "demo" ? "Modo demonstração: a primeira conta criada vira administradora." : "Leva menos de um minuto.")}
            {mode === "reset" && "Informe seu e-mail e enviamos um link para criar uma senha nova."}
          </p>

          <form onSubmit={submit} className="mt-8 space-y-3 text-left">
            {mode === "signup" && (
              <Field label="Nome">
                <Input className="h-12 rounded-[12px] px-4 text-base" value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" autoComplete="name" required />
              </Field>
            )}
            <Field label="E-mail">
              <Input className="h-12 rounded-[12px] px-4 text-base" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" autoComplete="email" required />
            </Field>
            {mode !== "reset" && (
              <Field label="Senha">
                <Input
                  className="h-12 rounded-[12px] px-4 text-base"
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
            {mode === "signup" && (
              <Field label={`Como você conheceu o ${branding.app_name}?`}>
                <Select className="h-12 rounded-[12px] px-4 text-base" value={heard} onChange={(e) => setHeard(e.target.value)}>
                  <option value="">Escolher (opcional)</option>
                  {HEARD_FROM.map((h) => <option key={h} value={h}>{h}</option>)}
                </Select>
              </Field>
            )}
            {mode === "signup" && (
              <label className="flex items-start gap-2.5 pt-1 text-sm text-muted">
                <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" required />
                <span>
                  Li e aceito os <Link to="/termos" target="_blank" className="text-primary-ink hover:underline">Termos de Uso</Link> e a{" "}
                  <Link to="/privacidade" target="_blank" className="text-primary-ink hover:underline">Política de Privacidade</Link>.
                </span>
              </label>
            )}
            <div className="pt-3">
              <Button type="submit" size="lg" className="h-12 w-full" loading={loading}>
                {mode === "login" ? "Continuar" : mode === "signup" ? "Criar conta" : "Enviar link"}
              </Button>
            </div>
          </form>

          <div className="mt-7 space-y-2 text-sm">
            {mode === "login" && (
              <p>
                <button type="button" onClick={() => setMode("reset")} className="text-primary-ink hover:underline">Esqueceu a senha?</button>
              </p>
            )}
            <p className="text-muted">
              {mode === "login" ? (
                <>Ainda não tem conta? <button onClick={() => setMode("signup")} className="text-primary-ink hover:underline">Criar conta</button></>
              ) : (
                <>Já tem conta? <button onClick={() => setMode("login")} className="text-primary-ink hover:underline">Entrar</button></>
              )}
            </p>
          </div>
        </div>
      </div>
      <footer className="border-t border-line px-6 py-4 text-center text-xs text-muted">
        {branding.tagline} · © {new Date().getFullYear()} {branding.app_name}
      </footer>
    </div>
  );
}
