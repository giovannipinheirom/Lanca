import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CornerDownLeft, Lock, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../state/appContext";
import { useModel } from "../state/models";
import { backend } from "../lib/backend";
import type { ChatMessage } from "../lib/types";
import { cn, errorMessage } from "../lib/utils";
import { Card, Spinner } from "./ui";
import { RichText } from "../tools/copies/CopyContent";

const CHIPS = [
  { label: "5 headlines para um anúncio", prompt: "Me dê 5 ideias de headlines para um anúncio. Pergunte antes o que eu vendo, se precisar." },
  { label: "Abrir Criativos", to: "/criativos" },
  { label: "Transformar um texto em carrossel", to: "/carrosseis" },
];

// Card "AI Assistant" do Dashboard. Conversa só no navegador (não fica salva).
// Liberado para quem tem o Robô de Copy completo (plano, compra avulsa ou admin).
export function AssistantChat({ firstName }: { firstName: string }) {
  const { access } = useApp();
  const [model] = useModel("text");
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const allowed = access.copies?.status === "full";

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  async function send(content: string) {
    const msg = content.trim();
    if (!msg || busy) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: msg }];
    setMessages(next);
    setText("");
    setBusy(true);
    try {
      const reply = await backend.assistantChat({ messages: next, model });
      setMessages([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      toast.error(errorMessage(e));
      setMessages(messages);
      setText(msg);
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    send(text);
  }

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="font-display text-lg font-bold">Assistente</p>
        {messages.length > 0 ? (
          <button onClick={() => setMessages([])} className="flex items-center gap-1 text-sm text-muted hover:text-fg" title="Nova conversa">
            <RotateCcw className="size-3" /> Limpar
          </button>
        ) : (
          <span className="font-mono text-xs text-muted">sem custo</span>
        )}
      </div>

      {messages.length === 0 ? (
        <>
          <p className="mt-2 text-sm text-muted">{firstName ? `${firstName}, pergunte` : "Pergunte"} sobre copy, anúncios e ofertas, ou comece por um atalho.</p>
          <div className="mt-3 divide-y divide-line overflow-hidden rounded-[var(--radius-control)] border border-line">
            {CHIPS.map((c) => (
              <button
                key={c.label}
                onClick={() => (c.prompt && allowed ? send(c.prompt) : navigate(c.to ?? "/copies"))}
                className="flex h-9 w-full items-center px-3 text-left text-sm hover:bg-surface-2"
              >
                {c.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <div ref={listRef} className="scroll-thin mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <div
              key={i}
              className={cn(
                "rounded-[var(--radius-control)] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap",
                m.role === "user" ? "ml-6 border border-line-strong bg-surface" : "mr-2 bg-surface-2",
              )}
            >
              {m.role === "assistant" ? <RichText text={m.content.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1$2")} className="space-y-0.5 text-sm" /> : m.content}
            </div>
          ))}
          {busy && <div className="mr-2 flex items-center gap-2 rounded-[var(--radius-control)] bg-surface-2 px-3 py-2 text-sm text-muted"><Spinner className="size-3.5" /> Escrevendo…</div>}
        </div>
      )}

      {allowed ? (
        <form onSubmit={submit} className="mt-3 flex items-center gap-2 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-1 focus-within:border-primary">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            placeholder="Escreva uma pergunta"
            className="h-7 min-w-0 flex-1 bg-transparent text-sm outline-none"
            aria-label="Mensagem para o assistente"
          />
          <button type="submit" disabled={busy || !text.trim()} className="flex size-7 items-center justify-center rounded-[var(--radius-control)] text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-40" aria-label="Enviar">
            <CornerDownLeft className="size-4" />
          </button>
        </form>
      ) : (
        <Link to="/configuracoes?aba=plano" className="mt-3 flex items-center gap-2 rounded-[var(--radius-control)] border border-dashed border-line-strong px-3 py-2 text-sm text-muted hover:text-fg">
          <Lock className="size-3.5 shrink-0" /> O chat com IA vem com o Robô de Copy. Ver planos
        </Link>
      )}
    </Card>
  );
}
