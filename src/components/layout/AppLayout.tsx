import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { FlaskConical } from "lucide-react";
import { useApp } from "../../state/app";
import { backend } from "../../lib/backend";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { Spinner } from "../ui";

function readCollapsed() {
  try { return localStorage.getItem("hubia-sidebar") === "collapsed"; } catch { return false; }
}

export function AppLayout() {
  const { ready, user, profile } = useApp();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    try { localStorage.setItem("hubia-sidebar", collapsed ? "collapsed" : "open"); } catch { /* sem armazenamento */ }
  }, [collapsed]);

  if (!ready) {
    return <div className="flex h-full items-center justify-center"><Spinner /></div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!profile) return <div className="flex h-full items-center justify-center"><Spinner /></div>;

  return (
    <div className="flex h-screen overflow-hidden">
      <div className="hidden lg:block">
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} />
      </div>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 shadow-2xl">
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      )}

      <div data-scroll-root className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        {backend.mode === "demo" && (
          <div className="flex items-center justify-center gap-2 bg-warning/10 px-4 py-1.5 text-center text-xs text-warning">
            <FlaskConical className="size-3.5 shrink-0" />
            Modo demonstração: os dados ficam só neste navegador. Conecte o Supabase no arquivo .env para usar de verdade.
          </div>
        )}
        <Topbar onMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 md:px-8 md:py-8">
          {profile.status === "blocked" ? (
            <div className="rounded-2xl border border-danger/30 bg-danger/5 p-6 text-sm text-danger">
              Sua conta está bloqueada. Fale com o suporte para reativar.
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}

export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { profile } = useApp();
  if (profile?.role !== "admin") return <Navigate to="/" replace />;
  return <>{children}</>;
}
