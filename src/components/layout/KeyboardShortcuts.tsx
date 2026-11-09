import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePendingGenerations } from "../../state/generationStatus";
import { Kbd, Modal } from "../ui";

// Teclado primeiro (seção 13.2-8): "?" abre a folha de atalhos; "g" seguido de uma letra navega.
// Também mantém o título da aba com o estado ("Gerando (2) · ...") enquanto a IA trabalha (seção 13.3).

const GO: Record<string, { to: string; label: string }> = {
  i: { to: "/", label: "Início" },
  o: { to: "/ofertas", label: "Minhas ofertas" },
  r: { to: "/radar", label: "Radar de ofertas" },
  a: { to: "/aprendizados", label: "Aprendizados" },
  b: { to: "/biblioteca", label: "Biblioteca" },
  c: { to: "/configuracoes", label: "Configurações" },
};

const typing = (el: EventTarget | null) => {
  const t = el as HTMLElement | null;
  return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
};

const PREFIX = /^Gerando \(\d+\) · /;

export function KeyboardShortcuts() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const waitingG = useRef<number | null>(null);
  const pending = usePendingGenerations();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.key === "?") { e.preventDefault(); setOpen((o) => !o); return; }
      if (waitingG.current) {
        window.clearTimeout(waitingG.current);
        waitingG.current = null;
        const dest = GO[e.key.toLowerCase()];
        if (dest) { e.preventDefault(); navigate(dest.to); }
        return;
      }
      if (e.key === "g") waitingG.current = window.setTimeout(() => { waitingG.current = null; }, 1200);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  useEffect(() => {
    const base = document.title.replace(PREFIX, "");
    document.title = pending > 0 ? `Gerando (${pending}) · ${base}` : base;
  }, [pending]);

  const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  const rows: [React.ReactNode, string][] = [
    [<><Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd><Kbd>K</Kbd></>, "Paleta de comandos: telas, ferramentas e ações"],
    [<Kbd>?</Kbd>, "Esta folha de atalhos"],
    [<Kbd>Esc</Kbd>, "Fechar janela ou menu"],
    ...Object.entries(GO).map(([k, v]) => [<><Kbd>g</Kbd><Kbd>{k}</Kbd></>, `Ir para ${v.label}`] as [React.ReactNode, string]),
  ];

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Atalhos de teclado">
      <ul className="divide-y divide-line">
        {rows.map(([keys, label], i) => (
          <li key={i} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <span>{label}</span>
            <span className="flex shrink-0 gap-1">{keys}</span>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
