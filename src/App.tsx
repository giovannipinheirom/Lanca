import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { AppProvider } from "./state/app";
import { useApp } from "./state/appContext";
import { AppLayout, RequireAdmin } from "./components/layout/AppLayout";
import { MENU_ORDER, TOOL_META } from "./lib/catalog";
import { Spinner } from "./components/ui";
import { Measurement } from "./components/Measurement";

// Cada tela é carregada sob demanda: o pacote inicial fica só com o layout e o estado
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Library = lazy(() => import("./pages/Library"));
const ToolPage = lazy(() => import("./pages/ToolPage"));
const Trainings = lazy(() => import("./pages/Trainings"));
const Settings = lazy(() => import("./pages/Settings"));
const Admin = lazy(() => import("./pages/admin/Admin"));
const PublicPage = lazy(() => import("./pages/PublicPage"));
const Landing = lazy(() => import("./pages/Landing"));
const RadarOfferPage = lazy(() => import("./pages/RadarOfferPage"));
const Radar = lazy(() => import("./pages/Radar"));
const Terms = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Terms })));
const Privacy = lazy(() => import("./pages/Legal").then((m) => ({ default: m.Privacy })));
const OffersList = lazy(() => import("./pages/offers/OffersList"));
const OfferPage = lazy(() => import("./pages/offers/OfferPage"));
const Learnings = lazy(() => import("./pages/Learnings"));
const CheckoutPage = lazy(() => import("./pages/Checkout").then((m) => ({ default: m.CheckoutPage })));
const ThankYouPage = lazy(() => import("./pages/Checkout").then((m) => ({ default: m.ThankYouPage })));

const Loading = () => <div className="flex h-full min-h-60 items-center justify-center"><Spinner /></div>;

function ThemedToaster() {
  const { theme } = useApp();
  return <Toaster richColors position="bottom-right" theme={theme} />;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Measurement />
        <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/p/:slug" element={<PublicPage />} />
          <Route path="/oferta" element={<Landing />} />
          <Route path="/assinar" element={<CheckoutPage />} />
          <Route path="/obrigado" element={<ThankYouPage />} />
          <Route path="/termos" element={<Terms />} />
          <Route path="/privacidade" element={<Privacy />} />
          <Route element={<AppLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="biblioteca" element={<Library />} />
            <Route path="radar" element={<Radar />} />
            <Route path="radar/:key" element={<RadarOfferPage />} />
            <Route path="ofertas" element={<OffersList />} />
            <Route path="ofertas/:id" element={<OfferPage />} />
            <Route path="aprendizados" element={<Learnings />} />
            {MENU_ORDER.map((id) => (
              <Route key={id} path={TOOL_META[id].path.slice(1)} element={<ToolPage key={id} id={id} />} />
            ))}
            <Route path="treinamentos" element={<Trainings />} />
            <Route path="configuracoes" element={<Settings />} />
            <Route path="admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
      <ThemedToaster />
    </AppProvider>
  );
}
