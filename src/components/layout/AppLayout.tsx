import { Suspense, useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useApp } from "../../state/appContext";
import { backend } from "../../lib/backend";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { KeyboardShortcuts } from "./KeyboardShortcuts";
import { Spinner } from "../ui";
import { TabsProvider } from "../../state/tabs";
import { PREVIEW_FREE_USES } from "../../lib/radarPreview";

function readCollapsed() {
  try { return localStorage.getItem("hubia-sidebar") === "collapsed"; } catch { return false; }
}

const Loading = () => <div className="flex min-h-60 items-center justify-center"><Spinner /></div>;

export function AppLayout() {
  const { ready, user, profile, radarPreview, setRadarPreview, resetRadarPreview, refresh } = useApp();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Entre 1024 e 1279 px o menu lateral começa recolhido (só ícones) para o conteúdo respirar; o botão ainda abre
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 1279px)").matches);
  const [narrowOpen, setNarrowOpen] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1279px)");
    const on = () => { setNarrow(mq.matches); setNarrowOpen(false); };
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => setMobileOpen(false), [location.pathname]);
  // Na prévia do Radar, o cadeado acompanha cada uso: recalcula o acesso ao trocar de tela
  useEffect(() => {
    if (radarPreview) refresh().catch(() => {});
  }, [location.pathname, radarPreview, refresh]);
  useEffect(() => {
    try { localStorage.setItem("hubia-sidebar", collapsed ? "collapsed" : "open"); } catch { /* sem armazenamento */ }
  }, [collapsed]);
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  if (!ready) {
    return <div className="flex h-full items-center justify-center"><Spinner /></div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!profile) return <div className="flex h-full items-center justify-center"><Spinner /></div>;

  return (
    <TabsProvider userId={user.id}>
    <div className="relative flex h-screen overflow-hidden">
      <KeyboardShortcuts />
      <div className="hidden lg:block">
        <Sidebar collapsed={narrow ? !narrowOpen : collapsed} onToggle={() => (narrow ? setNarrowOpen((o) => !o) : setCollapsed((c) => !c))} />
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-scrim backdrop-blur-[6px]" onClick={() => setMobileOpen(false)} />
          <div className="pop-in absolute inset-y-0 left-0 shadow-[var(--shadow-float)]">
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} layoutGroup="mobile" />
          </div>
        </div>
      )}

      <div data-scroll-root className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
        {backend.mode === "demo" && (
          <div className="flex items-center justify-center gap-2 bg-surface-2 px-4 py-2 text-center text-xs text-muted">
            <span className="rounded-full bg-warning/14 px-2 py-0.5 font-medium text-warning">Demonstração</span>
            Os dados ficam só neste navegador.<span className="hidden sm:inline"> Conecte o Supabase no arquivo .env para usar de verdade.</span>
          </div>
        )}
        {radarPreview && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-primary/10 px-4 py-2 text-center text-xs">
            <span>Você está vendo como cliente do Lança Radar: {PREVIEW_FREE_USES} uso por ferramenta de IA, depois o cadeado.</span>
            <button onClick={resetRadarPreview} className="text-primary-ink hover:underline">Zerar os usos</button>
            <button onClick={() => setRadarPreview(false)} className="text-primary-ink hover:underline">Voltar ao acesso de admin</button>
          </div>
        )}
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 md:px-10 md:py-10">
          {profile.status === "blocked" ? (
            <div className="rounded-[var(--radius-panel)] bg-danger/10 p-6 text-sm text-danger">
              Sua conta está bloqueada. Fale com o suporte para reativar.
            </div>
          ) : (
            <Suspense fallback={<Loading />}>
              <Outlet />
            </Suspense>
          )}
        </main>
      </div>
    </div>
    </TabsProvider>
  );
}

export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { profile } = useApp();
  if (profile?.role !== "admin") return <Navigate to="/" replace />;
  return <>{children}</>;
}
