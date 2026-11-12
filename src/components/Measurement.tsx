import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { captureAttribution } from "../lib/attribution";
import { getConsent, pixel, pixelConfigured, setConsent } from "../lib/track";
import { Button } from "./ui";

// Medição (briefing de 12/11/2026, §5): guarda a origem (UTM/fbclid), manda PageView a cada tela e pede o aceite
// dos cookies de medição (LGPD) antes de carregar o Pixel. Sem Pixel configurado, nada disso aparece.
export function Measurement() {
  const { pathname, search } = useLocation();
  const [consent, setLocal] = useState(getConsent);

  useEffect(() => { captureAttribution(search, pathname); }, [search, pathname]);
  useEffect(() => { if (consent === "aceito") pixel("PageView"); }, [pathname, consent]);

  if (!pixelConfigured() || consent) return null;
  const choose = (v: "aceito" | "recusado") => { setConsent(v); setLocal(v); };
  return (
    <div role="region" aria-label="Cookies" className="glass pop-in fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-xl flex-col gap-3 rounded-[18px] p-4 text-sm shadow-[var(--shadow-float)] sm:flex-row sm:items-center">
      <p className="flex-1 text-muted">
        Usamos cookies de medição para saber quais anúncios trazem quem gosta do app. Veja a <Link to="/privacidade" className="text-primary-ink hover:underline">Política de Privacidade</Link>.
      </p>
      <div className="flex shrink-0 gap-2">
        <Button size="sm" variant="ghost" onClick={() => choose("recusado")}>Recusar</Button>
        <Button size="sm" onClick={() => choose("aceito")}>Aceitar</Button>
      </div>
    </div>
  );
}
