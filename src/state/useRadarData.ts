import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { backend } from "../lib/backend";
import { computeRadarOffers, type RadarOffer, type RadarSnapshot, type RadarStatus, type RadarWatch, type WatchStatus } from "../lib/radar";
import { pointsByKey } from "../lib/radarInsights";
import { errorMessage } from "../lib/utils";
import { trackEvent } from "../lib/track";
import { useRadarAccess } from "./useRadarAccess";

// Dados do radar completo (16/11/2026): as leituras da mineração, as ofertas calculadas a partir delas (o mesmo
// cálculo da view, com o link do anúncio e o destino) e a Minha lista do cliente.
export function useRadarData() {
  const access = useRadarAccess();
  const [status, setStatus] = useState<RadarStatus | null>(null);
  const [snaps, setSnaps] = useState<RadarSnapshot[] | null>(null);
  const [watch, setWatch] = useState<RadarWatch[]>([]);

  useEffect(() => {
    backend.radarStatus().then(setStatus).catch(() => setStatus(null));
    if (!access) return;
    backend.listRadarSnapshots().then(setSnaps).catch(() => setSnaps([]));
    backend.listRadarWatch().then(setWatch).catch(() => setWatch([]));
  }, [access]);

  const offers: RadarOffer[] | null = useMemo(() => (snaps ? computeRadarOffers(snaps) : null), [snaps]);
  const { dates, points } = useMemo(() => pointsByKey(snaps ?? []), [snaps]);
  const watched = useMemo(() => new Set(watch.map((w) => w.offer_key)), [watch]);

  const saveWatch = useCallback(async (offerKey: string, patch: { status?: WatchStatus; nota?: string }) => {
    try {
      const w = await backend.saveRadarWatch(offerKey, patch);
      setWatch((list) => [w, ...list.filter((x) => x.offer_key !== offerKey)]);
      return w;
    } catch (e) {
      toast.error(errorMessage(e));
      return null;
    }
  }, []);

  const toggleWatch = useCallback(async (o: RadarOffer) => {
    if (watched.has(o.offer_key)) {
      try {
        await backend.removeRadarWatch(o.offer_key);
        setWatch((list) => list.filter((x) => x.offer_key !== o.offer_key));
        toast.success("Saiu da sua lista");
      } catch (e) { toast.error(errorMessage(e)); }
    } else {
      const w = await saveWatch(o.offer_key, { status: "acompanhando" });
      if (w) { toast.success("Salva na sua lista"); trackEvent("radar_offer_watched", { offer_key: o.offer_key }); }
    }
  }, [watched, saveWatch]);

  return { access, status, snaps, offers, dates, points, watch, watched, saveWatch, toggleWatch };
}

/** Endereço da página de uma oferta do radar. */
export const radarOfferHref = (key: string) => `/radar/${encodeURIComponent(key)}`;

/** "Começar esta oferta": cria a oferta do cliente ligada à linha do radar (retrato de hoje) e devolve o id. */
export async function createOfferFromRadar(o: RadarOffer): Promise<string> {
  const offer = await backend.createOffer({
    nome: o.oferta,
    origem: "radar",
    dna: o.nicho ? { nicho: o.nicho } : {},
    radar_ref: {
      offer_key: o.offer_key, oferta: o.oferta, anunciante: o.anunciante, page_id: o.page_id, nicho: o.nicho,
      link_ad_library: o.link_ad_library, anuncios_ativos: o.anuncios_ativos, ultima_data: o.ultima_data, variacao: o.variacao,
      link_anuncio: o.link_anuncio ?? null, url_destino: o.url_destino ?? null,
    },
  });
  trackEvent("radar_offer_started", { offer_id: offer.id, offer_key: o.offer_key, variacao: o.variacao });
  return offer.id;
}
