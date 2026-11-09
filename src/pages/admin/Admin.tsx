import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { backend } from "../../lib/backend";
import type { AdminOverview } from "../../lib/types";
import { formatMoney } from "../../lib/utils";
import { Card, Metric, PageHeader, Tabs } from "../../components/ui";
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
  const items: [string, string | number][] = [
    ["Clientes", o?.total_users ?? "–"],
    ["Ativos", o?.active_users ?? "–"],
    ["Receita mensal estimada", o ? formatMoney(o.mrr_cents) : "–"],
    ["Gerações · 30 dias", o?.generations_30d ?? "–"],
  ];
  return (
    <Card className="mb-8 grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="bg-surface p-4 md:p-5"><Metric label={label} value={value} /></div>
      ))}
    </Card>
  );
}

export default function Admin() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.value === params.get("aba")) ? params.get("aba") : "clientes") as Tab;
  return (
    <div>
      <PageHeader eyebrow="Operação" title="Administração" subtitle="Clientes, mineração do radar, base de conhecimento, planos, marca e pagamentos." />
      <Overview />
      <div className="scroll-thin -mx-4 mb-6 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Tabs<Tab> value={tab} onChange={(v) => setParams({ aba: v })} items={TABS} className="min-w-max flex-nowrap" />
      </div>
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
