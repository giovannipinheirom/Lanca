import { useState, type FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Check } from "lucide-react";
import { backend } from "../lib/backend";
import { useApp } from "../state/appContext";
import { errorMessage } from "../lib/utils";
import { Button, Field, Input } from "../components/ui";
import { Logo } from "../components/Logo";

type Mode = "login" | "signup" | "reset";

export default function Login() {
  const { user, ready, branding } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  if (ready && user) return <Navigate to={(location.state as { from?: string })?.from ?? "/"} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        await backend.signIn(email, password);
        navigate("/");
      } else if (mode === "signup") {
        await backend.signUp(name, email, password);
        if (backend.mode === "supabase") toast.success("Conta criada! Se pedirmos confirmação, confira seu e-mail.");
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
    login: "Entrar na sua conta",
    signup: "Criar sua conta",
    reset: "Recuperar senha",
  };

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:block">
        <div className="bg-brand absolute inset-0" />
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-32 -left-16 size-[28rem] rounded-full bg-black/10 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Logo className="[&_span]:text-white" />
          <div>
            <h2 className="font-display text-4xl leading-tight font-bold">
              {branding.tagline}
              <br />
              <span className="opacity-80">para criar mais, vender mais e escalar mais.</span>
            </h2>
            <ul className="mt-8 space-y-3 text-sm text-white/90">
              {["Criativos, carrosséis e thumbnails em segundos", "Copies com os métodos dos grandes copywriters", "Páginas, vídeos e influencers com IA"].map((t) => (
                <li key={t} className="flex items-center gap-2"><Check className="size-4" /> {t}</li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-white/60">© {new Date().getFullYear()} {branding.app_name}</p>
        </div>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <h1 className="font-display text-2xl font-bold">{titles[mode]}</h1>
          <p className="mt-1 text-sm text-muted">
            {mode === "login" && "Bem-vindo de volta. Entre para continuar criando."}
            {mode === "signup" && (backend.mode === "demo" ? "A primeira conta criada vira administradora." : "Leva menos de um minuto.")}
            {mode === "reset" && "Informe seu e-mail e enviaremos um link."}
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
                  placeholder="••••••••"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  minLength={6}
                  required
                />
              </Field>
            )}
            {mode === "login" && (
              <button type="button" onClick={() => setMode("reset")} className="text-xs text-muted hover:text-primary">
                Esqueci minha senha
              </button>
            )}
            <Button type="submit" variant="brand" size="lg" className="w-full" loading={loading}>
              {mode === "login" ? "Entrar" : mode === "signup" ? "Criar conta" : "Enviar link"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {mode === "login" ? (
              <>Ainda não tem conta? <button onClick={() => setMode("signup")} className="font-medium text-primary">Criar conta</button></>
            ) : (
              <>Já tem conta? <button onClick={() => setMode("login")} className="font-medium text-primary">Entrar</button></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
