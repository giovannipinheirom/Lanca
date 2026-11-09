import { useState } from "react";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { useApp } from "../../state/appContext";
import { backend } from "../../lib/backend";
import type { Branding } from "../../lib/types";
import { errorMessage } from "../../lib/utils";
import { Button, Card, Field, Input, Select } from "../../components/ui";

const FONTS = ["Cabinet Grotesk", "Sora", "Inter", "Poppins", "Montserrat", "Outfit", "Space Grotesk", "Manrope", "Plus Jakarta Sans", "Unbounded", "Syne"];

export default function BrandingAdmin() {
  const { branding, refreshBranding } = useApp();
  const [b, setB] = useState<Branding>(branding);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = <K extends keyof Branding>(k: K, v: Branding[K]) => setB((x) => ({ ...x, [k]: v }));

  async function upload(file: File) {
    setUploading(true);
    try {
      set("logo_url", await backend.adminUploadLogo(file));
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!b.app_name.trim()) return toast.error("Informe o nome da plataforma");
    setSaving(true);
    try {
      await backend.adminSaveBranding(b);
      await refreshBranding();
      toast.success("Marca atualizada para todos os clientes");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card className="space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome da plataforma"><Input value={b.app_name} onChange={(e) => set("app_name", e.target.value)} /></Field>
          <Field label="Frase de apresentação" hint="Aparece na tela de login."><Input value={b.tagline} onChange={(e) => set("tagline", e.target.value)} /></Field>
          <Field label="Cor principal">
            <div className="flex gap-2">
              <input type="color" value={b.primary_color} onChange={(e) => set("primary_color", e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-line bg-transparent" aria-label="Cor principal" />
              <Input value={b.primary_color} onChange={(e) => set("primary_color", e.target.value)} />
            </div>
          </Field>
          <Field label="Cor de destaque (gradiente)">
            <div className="flex gap-2">
              <input type="color" value={b.accent_color} onChange={(e) => set("accent_color", e.target.value)} className="h-10 w-12 cursor-pointer rounded-lg border border-line bg-transparent" aria-label="Cor de destaque" />
              <Input value={b.accent_color} onChange={(e) => set("accent_color", e.target.value)} />
            </div>
          </Field>
          <Field label="Fonte dos títulos">
            <Select value={b.font_display} onChange={(e) => set("font_display", e.target.value)}>
              {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
            </Select>
          </Field>
          <Field label="Link de suporte" hint="WhatsApp ou e-mail de atendimento."><Input placeholder="https://wa.me/55..." value={b.support_url ?? ""} onChange={(e) => set("support_url", e.target.value || null)} /></Field>
        </div>
        <Field label="Logo" hint="PNG ou SVG quadrado, fundo transparente.">
          <div className="flex items-center gap-3">
            {b.logo_url ? <img src={b.logo_url} alt="" className="size-12 rounded-xl border border-line object-contain" /> : <div className="size-12 rounded-xl border border-dashed border-line" />}
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-line px-4 text-sm hover:bg-surface-2">
              <Upload className="size-4" /> {uploading ? "Enviando..." : "Enviar logo"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            {b.logo_url && <Button variant="ghost" size="sm" onClick={() => set("logo_url", null)}>Remover</Button>}
          </div>
        </Field>
        <Button onClick={save} loading={saving}>Salvar marca</Button>
      </Card>

      <div>
        <p className="mb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Prévia</p>
        <Card className="overflow-hidden">
          <div className="flex items-center gap-2.5 border-b border-line p-4">
            {b.logo_url ? <img src={b.logo_url} alt="" className="size-8 rounded-lg object-contain" /> : <div className="size-8 rounded-lg" style={{ background: `linear-gradient(90deg, ${b.primary_color}, ${b.accent_color})` }} />}
            <span className="text-lg font-bold" style={{ fontFamily: b.font_display }}>{b.app_name}</span>
          </div>
          <div className="space-y-3 p-4">
            <p className="text-xl font-bold" style={{ fontFamily: b.font_display }}>{b.tagline}</p>
            <button className="h-10 w-full rounded-xl text-sm font-medium text-white" style={{ background: `linear-gradient(90deg, ${b.primary_color}, ${b.accent_color})` }}>+ Novo projeto</button>
            <div className="rounded-xl px-3 py-2 text-sm font-medium" style={{ background: `${b.primary_color}1a`, color: b.primary_color }}>Item ativo do menu</div>
          </div>
        </Card>
      </div>
    </div>
  );
}
