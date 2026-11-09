import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Radar as RadarIcon } from "lucide-react";
import { backend } from "../../lib/backend";
import { errorMessage } from "../../lib/utils";
import { Button, Field, Input, Modal } from "../ui";

// Oferta do zero: começa na Modelagem (sem oferta de referência para analisar)
export function NewOfferModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [nome, setNome] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setNome(""); }, [open]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    setSaving(true);
    try {
      const o = await backend.createOffer({ nome, origem: "zero" });
      onClose();
      navigate(`/ofertas/${o.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nova oferta do zero">
      <form onSubmit={create} className="space-y-4">
        <p className="text-sm text-muted">
          Sem oferta de referência, ela começa na Modelagem. Para partir de algo que já escala, use "Usar como base" no radar.
        </p>
        <Field label="Nome da oferta">
          <Input autoFocus value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Guia da Criança Calma" />
        </Field>
        <div className="flex justify-end gap-2">
          <Link to="/radar" onClick={onClose} className="inline-flex h-9 items-center gap-1.5 px-3 text-sm text-muted hover:text-fg">
            <RadarIcon className="size-4" /> Ir ao radar
          </Link>
          <Button type="submit" loading={saving} disabled={!nome.trim()}>Criar oferta</Button>
        </div>
      </form>
    </Modal>
  );
}

