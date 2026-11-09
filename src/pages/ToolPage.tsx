import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { ArrowLeft, Construction, Gift, Grid2x2, Library, Wand2 } from "lucide-react";
import { useApp } from "../state/appContext";
import { TOOL_META } from "../lib/catalog";
import type { ToolId } from "../lib/types";
import { checkoutLink, formatMoney } from "../lib/utils";
import { Badge, Button, EmptyState, Tabs } from "../components/ui";
import { LockCard } from "../components/LockCard";
import { TOOL_VIEWS } from "../tools/registry";
import type { TemplatePick, ToolTab } from "../tools/types";
import { GenerationGrid } from "./Library";
import { OfferToolBanner } from "../components/offers/OfferToolBanner";

// Tela-base de cada ferramenta: cabeçalho, abas Criar · Modelos · Biblioteca
// e a trava de acesso (ferramenta não comprada / gerações grátis).
// As telas próprias de cada ferramenta vêm de tools/registry.tsx.
export default function ToolPage({ id }: { id: ToolId }) {
  const meta = TOOL_META[id];
  const { toolById, access, plan, profile } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<ToolTab>("criar");
  const [pick, setPick] = useState<TemplatePick | null>(null);
  const tool = toolById(id);
  const a = access[id];
  const Icon = meta.icon;
  const views = TOOL_VIEWS[id];

  if (tool && (!tool.enabled || tool.coming_soon)) return <Navigate to="/" replace />;

  const locked = a?.status === "locked";
  const viewProps = { goTo: setTab, pick, setPick };

  let body;
  if (tab === "biblioteca") {
    body = views?.Library ? <views.Library {...viewProps} /> : <GenerationGrid tool={id} />;
  } else if (tab === "modelos" && views?.Models) {
    body = <views.Models {...viewProps} />;
  } else if (views?.Create) {
    // A tela de criação fica montada (escondida) nas outras abas; ver abaixo
    body = null;
  } else if (locked) {
    body = <LockCard id={id} />;
  } else {
    body = (
      <EmptyState
        icon={<Construction className="size-5" />}
        title={tab === "criar" ? `Gerador em construção (Fase ${meta.phase})` : `Galeria de modelos em construção (Fase ${meta.phase})`}
        text={
          plan?.byok
            ? "Seu plano usa sua própria chave de API. Deixe-a cadastrada em Configurações para quando a ferramenta for liberada."
            : "A base da plataforma (acesso, créditos e biblioteca) já está pronta para esta ferramenta."
        }
        action={plan?.byok ? <Link to="/configuracoes?aba=api"><Button variant="soft">Cadastrar chave de API</Button></Link> : undefined}
      />
    );
  }

  return (
    <div>
      <OfferToolBanner />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button onClick={() => navigate(-1)} className="rounded-lg p-1.5 text-muted hover:bg-surface-2" aria-label="Voltar">
          <ArrowLeft className="size-4" />
        </button>
        <span className="flex size-9 items-center justify-center rounded-xl text-white" style={{ background: meta.color }}>
          <Icon className="size-4" />
        </span>
        <h1 className="font-display text-xl font-bold">{tool?.name ?? meta.menuLabel}</h1>
        <Tabs<ToolTab>
          value={tab}
          onChange={setTab}
          className="ml-2"
          items={[
            { value: "criar" as const, label: views?.labels?.criar ?? "Criar", icon: <Wand2 className="size-3.5" /> },
            // Ferramenta pronta sem galeria (ex.: Thumbnails) não mostra a aba Modelos
            ...(!views || views.Models ? [{ value: "modelos" as const, label: views?.labels?.modelos ?? "Modelos", icon: <Grid2x2 className="size-3.5" /> }] : []),
            ...(views?.noLibrary ? [] : [{ value: "biblioteca" as const, label: views?.labels?.biblioteca ?? "Biblioteca", icon: <Library className="size-3.5" /> }]),
          ]}
        />
        {a?.status === "trial" && (
          <div className="ml-auto flex items-center gap-2">
            <Badge tone="success"><Gift className="size-3" /> {a.trials_left} {a.trials_left === 1 ? "geração grátis" : "gerações grátis"}</Badge>
            {/* Upsell já no teste: quem gostou compra sem esperar o cadeado */}
            {tool?.checkout_url ? (
              <a href={checkoutLink(tool.checkout_url, profile, "teste")} target="_blank" rel="noreferrer">
                <Button size="sm" variant="soft">Liberar por {formatMoney(tool.price_cents)}{tool.recurring ? "/mês" : ""}</Button>
              </a>
            ) : (
              <Link to="/configuracoes?aba=plano"><Button size="sm" variant="soft">Ver planos</Button></Link>
            )}
          </div>
        )}
      </div>
      {/* A tela da ferramenta continua montada nas outras abas para não perder o que foi preenchido
          (fotos enviadas, lote em andamento). Ela mostra o cadeado por conta própria. */}
      {views?.Create && (
        <div hidden={tab !== "criar"}>
          <views.Create {...viewProps} />
        </div>
      )}
      {body}
    </div>
  );
}
