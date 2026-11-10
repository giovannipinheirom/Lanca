import { useState } from "react";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { useApp } from "../../state/appContext";
import { backend } from "../../lib/backend";
import type { Branding } from "../../lib/types";
import { seedBranding } from "../../lib/backend/seed";
import { errorMessage } from "../../lib/utils";
import { Button, Card, Field, Input, Select } from "../../components/ui";

// "Inter" é o padrão de fábrica: nos aparelhos Apple a interface usa a fonte do sistema (San Francisco)
const FONTS = ["Inter", "Cabinet Grotesk", "Sora", "Poppins", "Montserrat", "Outfit", "Space Grotesk", "Manrope", "Plus Jakarta Sans", "Unbounded", "Syne"];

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

  const previewFont = b.font_display === "Inter" ? undefined : { fontFamily: `"${b.font_display}"` };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <Card className="space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome da plataforma"><Input value={b.app_name} onChange={(e) => set("app_name", e.target.value)} /></Field>
          <Field label="Frase de apresentação" hint="Aparece na tela de login."><Input value={b.tagline} onChange={(e) => set("tagline", e.target.value)} /></Field>
          <Field label="Cor principal">
            <div className="flex gap-2">
              <input type="color" value={b.primary_color} onChange={(e) => set("primary_color", e.target.value)} className="h-10 w-12 cursor-pointer rounded-[10px] border border-line-strong bg-transparent" aria-label="Cor principal" />
              <Input value={b.primary_color} onChange={(e) => set("primary_color", e.target.value)} />
            </div>
          </Field>
          <Field label="Cor de destaque">
            <div className="flex gap-2">
              <input type="color" value={b.accent_color} onChange={(e) => set("accent_color", e.target.value)} className="h-10 w-12 cursor-pointer rounded-[10px] border border-line-strong bg-transparent" aria-label="Cor de destaque" />
              <Input value={b.accent_color} onChange={(e) => set("accent_color", e.target.value)} />
            </div>
          </Field>
          <Field label="Fonte dos títulos">
            <Select value={b.font_display} onChange={(e) => set("font_display", e.target.value)}>
              {FONTS.map((f) => <option key={f} value={f}>{f === "Inter" ? "Padrão do sistema (San Francisco / Inter)" : f}</option>)}
            </Select>
          </Field>
          <Field label="Link de suporte" hint="WhatsApp ou e-mail de atendimento."><Input placeholder="https://wa.me/55..." value={b.support_url ?? ""} onChange={(e) => set("support_url", e.target.value || null)} /></Field>
        </div>
        <Field label="Logo" hint="PNG ou SVG quadrado, fundo transparente.">
          <div className="flex items-center gap-3">
            {b.logo_url ? <img src={b.logo_url} alt="" className="size-12 rounded-[27%] object-contain" /> : <div className="size-12 rounded-[27%] bg-fill" />}
            <label className="press inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-fill px-4 text-sm hover:brightness-95">
              <Upload className="size-4" /> {uploading ? "Enviando..." : "Enviar logo"}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            {b.logo_url && <Button variant="ghost" size="sm" onClick={() => set("logo_url", null)}>Remover</Button>}
          </div>
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={save} loading={saving}>Salvar marca</Button>
          {/* Volta cores e fonte ao padrão de fábrica (nome, logo e frase ficam); só vale depois de salvar */}
          <Button
            variant="ghost"
            onClick={() => setB((x) => ({ ...x, primary_color: seedBranding.primary_color, accent_color: seedBranding.accent_color, font_display: seedBranding.font_display }))}
          >
            Usar as cores de fábrica
          </Button>
        </div>
      </Card>

      <div>
        <p className="mb-2 px-1 text-xs font-semibold text-muted">Prévia</p>
        <Card className="overflow-hidden">
          <div className="flex items-center gap-2.5 border-b border-line p-4">
            {b.logo_url ? <img src={b.logo_url} alt="" className="size-8 rounded-[27%] object-contain" /> : <div className="size-8 rounded-[27%]" style={{ background: b.primary_color }} />}
            <span className="text-lg font-bold" style={previewFont}>{b.app_name}</span>
          </div>
          <div className="space-y-3 p-4">
            <p className="text-xl font-bold" style={previewFont}>{b.tagline}</p>
            <button className="h-10 w-full rounded-full text-sm text-white" style={{ background: b.primary_color }}>Criar oferta</button>
            <div className="rounded-full px-3.5 py-1.5 text-sm font-medium" style={{ background: `${b.primary_color}1f`, color: b.primary_color }}>Etiqueta de destaque</div>
          </div>
        </Card>
      </div>
    </div>
  );
}
