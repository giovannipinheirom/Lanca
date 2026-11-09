import { createLocalBackend } from "./local";
import { createSupabaseBackend } from "./supabase";
import type { Backend } from "./types";
import { getActiveOffer } from "../../state/activeOffer";
import { trackGeneration } from "../../state/generationStatus";
import type { Generation } from "../types";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// Chamadas que geram algo numa ferramenta: com uma oferta ativa, levam offer_id e a hipótese (seção 4, F3)
const GENERATION_METHODS = new Set([
  "generateCreative", "generateImage", "writeCopy", "carouselScript", "carouselImage", "influencerPhoto", "startVideo", "generatePage",
]);

// Chamadas de IA que contam como "gerando" no título da aba
const TRACKED = new Set([...GENERATION_METHODS, "analyzeOffer", "buildOffer", "advise", "copyAngles", "copyMasters", "carouselCaption", "editPageAi", "addPageSection"]);

function withActiveOffer(inner: Backend): Backend {
  return new Proxy(inner, {
    get(target, prop, receiver) {
      const orig = Reflect.get(target, prop, receiver);
      if (typeof orig !== "function") return orig;
      if (!GENERATION_METHODS.has(String(prop))) {
        return TRACKED.has(String(prop)) ? (...args: unknown[]) => trackGeneration(orig.apply(target, args)) : orig;
      }
      return (...args: unknown[]) => trackGeneration(run(...args));
      async function run(...args: unknown[]) {
        const offer = getActiveOffer();
        if (!offer || !args[0] || typeof args[0] !== "object") return orig.apply(target, args);
        const req = { ...(args[0] as object), offer_id: offer.id, hypothesis: offer.hypothesisId ? { id: offer.hypothesisId } : undefined };
        const result = await orig.apply(target, [req, ...args.slice(1)]);
        // No modo demonstração não há servidor para ligar a geração à oferta
        const gen = result as Partial<Generation> | undefined;
        if (inner.mode === "demo" && gen?.id && gen.tool_id) {
          await target.attachGenerationToOffer(gen.id, offer.id, offer.hypothesisId);
          return { ...gen, offer_id: offer.id, hypothesis_id: offer.hypothesisId };
        }
        return result;
      }
    },
  });
}

// Sem as variáveis do Supabase (.env no computador ou Environment Variables na Vercel), o app roda em modo demonstração
export const backend = withActiveOffer(url && key ? createSupabaseBackend(url, key) : createLocalBackend());
export type { Backend, SessionUser } from "./types";
