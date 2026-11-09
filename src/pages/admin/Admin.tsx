import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Activity, DollarSign, UserCheck, Users } from "lucide-react";
import { backend } from "../../lib/backend";
import type { AdminOverview } from "../../lib/types";
import { formatMoney } from "../../lib/utils";
import { Card, PageHeader, Tabs } from "../../components/ui";
import Clients from "./Clients";
import { PlansAdmin, ToolsAdmin } from "./PlansTools";
import BrandingAdmin from "./BrandingAdmin";
import PaymentsAdmin from "./PaymentsAdmin";
import TrainingsAdmin from "./TrainingsAdmin";
import TemplatesAdmin from "./TemplatesAdmin";
import LandingAdmin from "./LandingAdmin";
import MiningAdmin from "./MiningAdmin";
import KnowledgeAdmin from "./KnowledgeAdmin";

type Tab = "mineracao" | "conhecimento" | "clientes" | "planos" | "ferramentas" | "modelos" | "marca" | "pagamentos" | "landing" | "treinamentos";
const TABS: { value: Tab; label: string }[] = [
  { value: "clientes", label: "Clientes" },
  { value: "mineracao", label: "Mineração" },
  { value: "conhecimento", label: "Base de conhecimento" },
  { value: "planos", label: "Planos" },
  { value: "ferramentas", label: "Ferramentas" },
  { value: "modelos", label: "Modelos" },
  { value: "marca", label: "Marca (white label)" },
  { value: "pagamentos", label: "Pagamentos" },
  { value: "landing", label: "Landing page" },
  { value: "treinamentos", label: "Treinamentos" },
];

function Overview() {
  const [o, setO] = useState<AdminOverview | null>(null);
  useEffect(() => { backend.adminOverview().then(setO).catch(() => {}); }, []);
  const cards = [
    { label: "Clientes", value: o?.total_users ?? "–", icon: Users, color: "#6d5efc" },
    { label: "Ativos", value: o?.active_users ?? "–", icon: UserCheck, color: "#10b981" },
    { label: "Receita mensal estimada", value: o ? formatMoney(o.mrr_cents) : "–", icon: DollarSign, color: "#f59e0b" },
    { label: "Gerações (30 dias)", value: o?.generations_30d ?? "–", icon: Activity, color: "#3b82f6" },
  ];
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((c) => (
        <Card key={c.label} className="flex items-center gap-3 p-4">
          <span className="flex size-10 items-center justify-center rounded-xl text-white" style={{ background: c.color }}><c.icon className="size-5" /></span>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold">{c.value}</p>
            <p className="truncate text-xs text-muted">{c.label}</p>
          </div>
        </Card>
      ))}
    </div>
  );
}

export default function Admin() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get("aba")) ? params.get("aba") : "clientes") as Tab;
  return (
    <div>
      <PageHeader eyebrow="Operação" title="Administração" subtitle="Clientes, planos, liberação de ferramentas, marca e pagamentos." />
      <Overview />
      <Tabs<Tab> value={tab} onChange={(v) => setParams({ aba: v })} items={TABS} className="mb-6" />
      {tab === "clientes" && <Clients />}
      {tab === "mineracao" && <MiningAdmin />}
      {tab === "conhecimento" && <KnowledgeAdmin />}
      {tab === "planos" && <PlansAdmin />}
      {tab === "ferramentas" && <ToolsAdmin />}
      {tab === "modelos" && <TemplatesAdmin />}
      {tab === "marca" && <BrandingAdmin />}
      {tab === "pagamentos" && <PaymentsAdmin />}
      {tab === "landing" && <LandingAdmin />}
      {tab === "treinamentos" && <TrainingsAdmin />}
    </div>
  );
}
