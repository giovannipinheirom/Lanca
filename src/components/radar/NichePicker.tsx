import { useState } from "react";
import { toast } from "sonner";
import { backend } from "../../lib/backend";
import { cn, errorMessage } from "../../lib/utils";
import { useApp } from "../../state/appContext";
import { Button, Card } from "../ui";

// Nichos de interesse (17/11/2026): o radar prioriza esses nichos nas 3 da semana, no filtro "Só meus nichos" e
// nos alertas do sino. Aparece sozinho na primeira visita; depois, pelo "editar".
export function NichePicker({ available, onDone }: { available: string[]; onDone?: () => void }) {
  const { profile, refresh } = useApp();
  const [picked, setPicked] = useState<string[]>(profile?.nichos_interesse ?? []);
  const [busy, setBusy] = useState(false);
  const toggle = (n: string) => setPicked((p) => (p.includes(n) ? p.filter((x) => x !== n) : p.length >= 20 ? p : [...p, n]));
  async function save() {
    setBusy(true);
    try {
      await backend.updateMyProfile({ nichos_interesse: picked });
      await refresh();
      toast.success(picked.length ? "Nichos salvos: o radar prioriza estes." : "Nichos limpos.");
      onDone?.();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card className="p-5">
      <h2 className="font-display text-xl font-bold">Quais nichos você quer acompanhar?</h2>
      <p className="mt-1 text-sm text-muted">O radar põe estes nichos na frente das 3 da semana e avisa no sino quando eles mudam.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {available.map((n) => (
          <button key={n} type="button" onClick={() => toggle(n)} aria-pressed={picked.includes(n)}
            className={cn("press h-8 rounded-full px-3.5 text-sm", picked.includes(n) ? "bg-fg text-bg" : "bg-fill text-fg hover:brightness-95")}>
            {n}
          </button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        <Button size="sm" loading={busy} onClick={save}>{picked.length ? `Salvar ${picked.length} ${picked.length === 1 ? "nicho" : "nichos"}` : "Salvar sem nichos"}</Button>
        {onDone && <Button size="sm" variant="ghost" onClick={onDone}>Agora não</Button>}
      </div>
    </Card>
  );
}
