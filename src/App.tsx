import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AppProvider, useApp } from "./state/app";
import { AppLayout, RequireAdmin } from "./components/layout/AppLayout";
import { MENU_ORDER, TOOL_META } from "./lib/catalog";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Library from "./pages/Library";
import ToolPage from "./pages/ToolPage";
import Trainings from "./pages/Trainings";
import Settings from "./pages/Settings";
import Admin from "./pages/admin/Admin";
import PublicPage from "./pages/PublicPage";
import Landing from "./pages/Landing";

function ThemedToaster() {
  const { theme } = useApp();
  return <Toaster richColors position="bottom-right" theme={theme} />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/p/:slug" element={<PublicPage />} />
          <Route path="/oferta" element={<Landing />} />
          <Route element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="biblioteca" element={<Library />} />
            {MENU_ORDER.map((id) => (
              <Route key={id} path={TOOL_META[id].path.slice(1)} element={<ToolPage key={id} id={id} />} />
            ))}
            <Route path="treinamentos" element={<Trainings />} />
            <Route path="configuracoes" element={<Settings />} />
            <Route path="admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <ThemedToaster />
    </AppProvider>
  );
}
