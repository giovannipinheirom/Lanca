import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, RotateCcw, Send, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../state/app";
import { useModel } from "../state/models";
import { backend } from "../lib/backend";
import type { ChatMessage } from "../lib/types";
import { cn, errorMessage } from "../lib/utils";
import { Card, Spinner } from "./ui";
import { RichText } from "../tools/copies/CopyContent";

const CHIPS = [
  { label: "Criar um criativo para tráfego", to: "/criativos" },
  { label: "Gerar 5 ideias de headlines", prompt: "Me dê 5 ideias de headlines para um anúncio. Pergunte antes o que eu vendo, se precisar." },
  { label: "Transformar texto em carrossel", to: "/carrosseis" },
];

// Card "AI Assistant" do Dashboard. Conversa só no navegador (não fica salva).
// Liberado para quem tem o Robô de Copy completo (plano, compra avulsa ou admin).
export function AssistantChat({ firstName }: { firstName: string }) {
  const { branding, access } = useApp();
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
        <p className="flex items-center gap-2 font-display text-sm font-semibold">
          <span className="bg-brand flex size-7 items-center justify-center rounded-lg text-white"><Sparkles className="size-3.5" /></span>
          {branding.app_name} AI Assistant
        </p>
        {messages.length > 0 ? (
          <button onClick={() => setMessages([])} className="flex items-center gap-1 text-[11px] text-muted hover:text-fg" title="Nova conversa">
            <RotateCcw className="size-3" /> Limpar
          </button>
        ) : (
          <span className="flex items-center gap-1 text-[11px] text-success"><span className="size-1.5 rounded-full bg-success" /> Online</span>
        )}
      </div>

      {messages.length === 0 ? (
        <>
          <p className="mt-3 text-sm">Oi, {firstName}! 👋</p>
          <p className="text-xs text-muted">Como posso te ajudar hoje?</p>
          <div className="mt-3 space-y-2">
            {CHIPS.map((c) => (
              <button
                key={c.label}
                onClick={() => (c.prompt && allowed ? send(c.prompt) : navigate(c.to ?? "/copies"))}
                className="w-full rounded-xl bg-surface-2 px-3 py-2 text-left text-xs hover:bg-primary/10 hover:text-primary"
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
                "rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap",
                m.role === "user" ? "ml-6 bg-primary text-white" : "mr-2 bg-surface-2",
              )}
            >
              {m.role === "assistant" ? <RichText text={m.content.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1$2")} className="space-y-0.5 text-xs" /> : m.content}
            </div>
          ))}
          {busy && <div className="mr-2 flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted"><Spinner className="size-3.5" /> Pensando...</div>}
        </div>
      )}

      {allowed ? (
        <form onSubmit={submit} className="mt-3 flex items-center gap-2 rounded-xl border border-line px-3 py-1.5 focus-within:border-primary">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            placeholder="Digite sua solicitação..."
            className="min-w-0 flex-1 bg-transparent text-xs outline-none"
            aria-label="Mensagem para o assistente"
          />
          <button type="submit" disabled={busy || !text.trim()} className="bg-brand flex size-7 items-center justify-center rounded-lg text-white disabled:opacity-50" aria-label="Enviar">
            <Send className="size-3.5" />
          </button>
        </form>
      ) : (
        <Link to="/configuracoes?aba=plano" className="mt-3 flex items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-muted hover:text-fg">
          <Lock className="size-3.5 shrink-0" /> O chat com IA vem com o Robô de Copy. Ver planos
        </Link>
      )}
    </Card>
  );
}
