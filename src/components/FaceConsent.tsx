import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ScanFace } from "lucide-react";
import { useApp } from "../state/appContext";
import { backend } from "../lib/backend";
import { errorMessage } from "../lib/utils";
import { Button, Card } from "./ui";

// Consentimento específico (LGPD, plano seção 10) antes de enviar fotos de rosto no Fotos Pro e no Influencer IA.
// Fica registrado no perfil (face_consent_at); o servidor também confere antes de gerar.
function ConsentCard() {
  const { refresh } = useApp();
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);

  async function accept() {
    setSaving(true);
    try {
      await backend.updateMyProfile({ face_consent_at: new Date().toISOString() });
      await refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="mx-auto max-w-2xl p-6 md:p-8">
      <ScanFace className="size-7" />
      <h2 className="mt-4 font-display text-2xl font-bold">Antes de enviar fotos de rosto</h2>
      <div className="mt-3 space-y-2 text-sm text-muted">
        <p>Esta ferramenta trata fotos de rosto, que a LGPD considera dado pessoal (e, para identificar alguém, dado sensível). Por isso pedimos o seu consentimento específico:</p>
        <ul className="list-inside list-disc space-y-1">
          <li>As fotos são usadas só para gerar as imagens que você pedir, e ficam no seu espaço privado.</li>
          <li>Você só envia fotos suas ou de quem autorizou por escrito o uso da própria imagem.</li>
          <li>Não envie fotos de crianças nem de pessoas famosas.</li>
          <li>Você pode apagar as fotos e pedir a exclusão dos seus dados a qualquer momento.</li>
        </ul>
        <p>Detalhes na <Link to="/privacidade" target="_blank" className="text-fg underline underline-offset-2">Política de Privacidade</Link>.</p>
      </div>
      <label className="mt-5 flex items-start gap-2.5 text-sm">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--primary)]" />
        <span>Concordo com o tratamento das fotos de rosto para esta finalidade e declaro ter autorização de quem aparece nelas.</span>
      </label>
      <Button className="mt-5" onClick={accept} loading={saving} disabled={!checked}>Continuar</Button>
    </Card>
  );
}

/** Envolve a tela da ferramenta: sem consentimento registrado, mostra o pedido no lugar dela. */
export function FaceConsentGate({ children }: { children: ReactNode }) {
  const { profile } = useApp();
  if (profile && profile.role !== "admin" && !profile.face_consent_at) return <ConsentCard />;
  return <>{children}</>;
}
