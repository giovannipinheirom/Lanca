import { FaceConsentGate } from "../components/FaceConsent";
import FotosCreate from "./fotos/FotosCreate";
import InfluencerCreate from "./influencer/InfluencerCreate";
import type { ToolViewProps } from "./types";

// Ferramentas que recebem fotos de rosto: consentimento LGPD antes de usar (plano, seção 10)
export function FotosGated(p: ToolViewProps) {
  return <FaceConsentGate><FotosCreate {...p} /></FaceConsentGate>;
}

export function InfluencerGated() {
  return <FaceConsentGate><InfluencerCreate /></FaceConsentGate>;
}
