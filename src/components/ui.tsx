import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type PointerEvent, type ReactNode, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { Loader2, X } from "lucide-react";
import { cn } from "../lib/utils";
import { prefersReducedMotion, uiTransition } from "../styles/motion";

// Componentes base do Lança (seções 12 e 13 do plano): raio por função (4 px controles, 10 px painéis),
// borda fina no lugar de sombra, um destaque só, botões com peso e números em mono tabular.

type ButtonVariant = "brand" | "primary" | "outline" | "ghost" | "danger" | "soft";

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}>(function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...rest }, ref) {
  const solid = variant === "brand" || variant === "primary";
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-2 rounded-[var(--radius-control)] font-medium whitespace-nowrap select-none disabled:cursor-not-allowed disabled:opacity-55",
        size === "sm" && "h-8 px-3 text-sm",
        size === "md" && "h-9 px-3.5 text-sm",
        size === "lg" && "h-11 px-5 text-base",
        solid && "press bg-primary text-on-primary hover:brightness-[1.06]",
        variant === "outline" && "press border border-line-strong bg-surface text-fg hover:border-fg/40",
        variant === "soft" && "bg-surface-2 text-fg hover:bg-line",
        variant === "ghost" && "text-muted hover:bg-surface-2 hover:text-fg",
        variant === "danger" && "border border-danger/30 text-danger hover:bg-danger/8",
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
});

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-[var(--radius-panel)] border border-line bg-surface", className)}>{children}</div>;
}

// Painel clicável com inclinação 3D leve e reflexo que segue o cursor (CSS, sem WebGL).
// Fica parado com "menos movimento" e em telas de toque.
export function TiltCard({ className, children, ...rest }: {
  className?: string;
  children: ReactNode;
} & React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse" || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--ry", `${(x - 0.5) * 5}deg`);
    el.style.setProperty("--rx", `${(0.5 - y) * 5}deg`);
    el.style.setProperty("--mx", `${x * 100}%`);
    el.style.setProperty("--my", `${y * 100}%`);
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--rx", "0deg");
    ref.current?.style.setProperty("--ry", "0deg");
  };
  return (
    <div ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className={cn("tilt relative", className)} {...rest}>
      {children}
    </div>
  );
}

const fieldBase =
  "w-full rounded-[var(--radius-control)] border border-line-strong bg-surface text-sm text-fg outline-none placeholder:text-muted/80 hover:border-fg/30 focus:border-primary focus:ring-2 focus:ring-primary/20";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(fieldBase, "h-9 px-3", className)} {...rest} />;
});

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-24 px-3 py-2 leading-relaxed", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldBase, "h-9 px-2.5", className)} {...rest}>
      {children}
    </select>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium text-fg">{label}</span>
      {children}
      {hint && <span className="block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "brand" | "success" | "warning" | "danger"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[2px] border px-1.5 font-mono text-xs leading-5",
        tone === "neutral" && "border-line bg-surface-2 text-muted",
        tone === "brand" && "border-primary/35 bg-primary/10 text-primary-ink",
        tone === "success" && "border-success/30 bg-success/10 text-success",
        tone === "warning" && "border-warning/30 bg-warning/10 text-warning",
        tone === "danger" && "border-danger/30 bg-danger/10 text-danger",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cn("rounded-[2px] border border-line-strong bg-surface px-1.5 font-mono text-xs leading-5 text-muted", className)}>{children}</kbd>;
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-5 w-9 shrink-0 rounded-[3px] border", checked ? "border-primary bg-primary" : "border-line-strong bg-surface-2")}
    >
      <span className={cn("absolute top-[2px] size-3.5 rounded-[2px] bg-surface shadow-[var(--shadow-hairline)] transition-[left]", checked ? "left-[18px] bg-on-primary" : "left-[2px] bg-muted")} />
    </button>
  );
}

// Abas com um indicador que desliza de uma aba para a outra (continuidade, não corte)
export function Tabs<T extends string>({ value, onChange, items, className }: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; icon?: ReactNode }[];
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("flex flex-wrap gap-1 border-b border-line", className)} role="tablist">
      {items.map((it) => {
        const active = value === it.value;
        return (
          <button
            key={it.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn("relative inline-flex h-9 items-center gap-1.5 px-3 text-sm", active ? "font-medium text-fg" : "text-muted hover:text-fg")}
          >
            {it.icon}
            {it.label}
            {active && <motion.span layoutId={`tab-${id}`} transition={uiTransition} className="absolute inset-x-2 -bottom-px h-0.5 bg-primary" />}
          </button>
        );
      })}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, wide }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  // Portal: um ancestral com transform ou backdrop-filter prenderia o "fixed" dentro dele
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e0e0c]/45 p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={cn("pop-in flex max-h-[90vh] w-full flex-col rounded-[var(--radius-panel)] border border-line bg-surface shadow-[var(--shadow-float)]", wide ? "max-w-2xl" : "max-w-md")}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="rounded-[var(--radius-control)] p-1 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Fechar">
            <X className="size-4" />
          </button>
        </div>
        <div className="scroll-thin overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-[var(--radius-panel)] border border-dashed border-line-strong px-6 py-10">
      <div className="flex size-10 items-center justify-center rounded-[var(--radius-control)] border border-line bg-surface-2 text-fg">{icon}</div>
      <div>
        <p className="font-display text-lg font-bold">{title}</p>
        {text && <p className="mt-1 max-w-md text-sm text-muted">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-2 font-mono text-xs tracking-wide text-muted uppercase">{eyebrow}</p>}
        <h1 className="reveal-mask font-display text-3xl font-bold md:text-4xl">{title}</h1>
        {subtitle && <p className="reveal-mask-2 mt-2 max-w-2xl text-base text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("size-5 animate-spin text-muted", className)} aria-label="Carregando" />;
}

// Contador mecânico: cada dígito gira até o valor novo, sem quicar (números de negócio nunca quicam)
export function Odometer({ value, className }: { value: number; className?: string }) {
  const text = Math.max(0, Math.round(value)).toLocaleString("pt-BR");
  return (
    <span className={cn("inline-flex font-mono tabular", className)} aria-label={text} role="text">
      {[...text].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={text.length - i} className="odo-digit" aria-hidden="true">
            <span className="odo-reel" style={{ transform: `translateY(-${Number(ch) * 10}%)` }}>
              {"0123456789".split("").map((d) => <span key={d}>{d}</span>)}
            </span>
          </span>
        ) : (
          <span key={`s${text.length - i}`} aria-hidden="true">{ch}</span>
        ),
      )}
    </span>
  );
}

// Leitura de instrumento: rótulo curto, número grande em mono e uma linha de contexto
export function Metric({ label, value, detail, className }: { label: string; value: ReactNode; detail?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-mono text-2xl font-medium tabular">{value}</p>
      {detail && <p className="mt-0.5 truncate text-sm text-muted">{detail}</p>}
    </div>
  );
}
