import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { CornerDownLeft, Search } from "lucide-react";
import { useApp } from "../../state/appContext";
import { backend } from "../../lib/backend";
import { MENU_ORDER, TOOL_META } from "../../lib/catalog";
import { cn } from "../../lib/utils";
import { Kbd } from "../ui";

// Paleta de comandos (seção 13.2-8): busca telas, ferramentas e ações. Ctrl/⌘ K abre de qualquer lugar.
interface Command {
  id: string;
  group: "Ir para" | "Ferramentas" | "Ações";
  label: string;
  keywords?: string;
  run: () => void;
}

const normalize = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function CommandPalette({ open, onClose, onNewOffer }: { open: boolean; onClose: () => void; onNewOffer: () => void }) {
  const navigate = useNavigate();
  const { profile, theme, setTheme, toolById } = useApp();
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const commands = useMemo<Command[]>(() => {
    const go = (to: string) => () => navigate(to);
    const list: Command[] = [
      { id: "inicio", group: "Ir para", label: "Início", keywords: "dashboard painel", run: go("/") },
      { id: "ofertas", group: "Ir para", label: "Minhas ofertas", keywords: "oferta fase portão dna", run: go("/ofertas") },
      { id: "radar", group: "Ir para", label: "Radar de ofertas", keywords: "ofertas escalando mineração biblioteca de anúncios", run: go("/radar") },
      { id: "aprendizados", group: "Ir para", label: "Aprendizados", keywords: "padrões pós-mortem lições", run: go("/aprendizados") },
      { id: "biblioteca", group: "Ir para", label: "Biblioteca", keywords: "salvos projetos", run: go("/biblioteca") },
      { id: "plano", group: "Ir para", label: "Plano e créditos", keywords: "assinatura recarga saldo", run: go("/configuracoes?aba=plano") },
      { id: "chaves", group: "Ir para", label: "Chaves de API", keywords: "byok openai google", run: go("/configuracoes?aba=api") },
      { id: "treinamentos", group: "Ir para", label: "Treinamentos", keywords: "aulas", run: go("/treinamentos") },
      { id: "config", group: "Ir para", label: "Configurações", keywords: "perfil conta", run: go("/configuracoes") },
      ...MENU_ORDER.filter((id) => {
        const t = toolById(id);
        return t?.enabled && !t.coming_soon;
      }).map((id): Command => ({
        id: `tool-${id}`, group: "Ferramentas", label: toolById(id)?.name ?? TOOL_META[id].menuLabel, keywords: TOOL_META[id].menuLabel, run: go(TOOL_META[id].path),
      })),
      { id: "nova-oferta", group: "Ações", label: "Nova oferta do zero", keywords: "criar oferta", run: () => onNewOffer() },
      { id: "tema", group: "Ações", label: theme === "dark" ? "Usar tema claro" : "Usar tema escuro", keywords: "tema modo escuro claro", run: () => setTheme(theme === "dark" ? "light" : "dark") },
      { id: "sair", group: "Ações", label: "Sair da conta", keywords: "logout", run: () => { backend.signOut(); } },
    ];
    if (profile?.role === "admin") list.splice(9, 0, { id: "admin", group: "Ir para", label: "Administração", keywords: "admin clientes planos", run: go("/admin") });
    return list;
  }, [navigate, profile?.role, theme, setTheme, toolById, onNewOffer]);

  const results = useMemo(() => {
    const n = normalize(q.trim());
    if (!n) return commands;
    return commands.filter((c) => normalize(`${c.label} ${c.keywords ?? ""}`).includes(n));
  }, [q, commands]);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setIndex(0);
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => setIndex(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: "nearest" });
  }, [index]);

  if (!open) return null;

  const run = (c?: Command) => {
    if (!c) return;
    onClose();
    c.run();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); run(results[index]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };

  let lastGroup = "";
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#0e0e0c]/45 px-4 pt-[12vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Paleta de comandos"
        onMouseDown={(e) => e.stopPropagation()}
        className="pop-in w-full max-w-xl overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface shadow-[var(--shadow-float)]"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          <Search className="size-4 text-muted" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Ir para uma tela, abrir uma ferramenta ou executar uma ação"
            className="h-12 flex-1 bg-transparent text-base outline-none placeholder:text-muted/80"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-activedescendant={results[index] ? `cmd-${results[index].id}` : undefined}
          />
          <Kbd>Esc</Kbd>
        </div>
        <div ref={listRef} id="cmd-list" role="listbox" className="scroll-thin max-h-[52vh] overflow-y-auto p-1.5">
          {results.length === 0 && <p className="px-3 py-6 text-sm text-muted">Nada com "{q}". Tente o nome de uma ferramenta ou tela.</p>}
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null;
            lastGroup = c.group;
            return (
              <div key={c.id}>
                {header && <p className="px-2.5 pt-2.5 pb-1 font-mono text-xs text-muted">{header}</p>}
                <button
                  id={`cmd-${c.id}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === index}
                  onMouseMove={() => setIndex(i)}
                  onClick={() => run(c)}
                  className={cn("flex h-9 w-full items-center gap-2 rounded-[var(--radius-control)] px-2.5 text-left text-sm", i === index ? "bg-surface-2 text-fg" : "text-fg/85")}
                >
                  <span className="flex-1 truncate">{c.label}</span>
                  {i === index && <CornerDownLeft className="size-3.5 text-muted" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 border-t border-line px-4 py-2 text-sm text-muted">
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> navegar</span>
          <span className="flex items-center gap-1"><Kbd>Enter</Kbd> abrir</span>
          <span className="ml-auto flex items-center gap-1"><Kbd>?</Kbd> todos os atalhos</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
