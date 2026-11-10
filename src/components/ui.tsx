import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type PointerEvent, type ReactNode, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { Loader2, X } from "lucide-react";
import { cn } from "../lib/utils";
import { prefersReducedMotion, uiTransition } from "../styles/motion";

// Componentes base no padrão Apple: botões em cápsula, superfícies brancas de 18 px sem moldura pesada,
// seletor segmentado no lugar de abas, interruptor do iOS, folhas translúcidas e um só azul de ação.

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
        "press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-normal whitespace-nowrap select-none disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" && "h-8 px-3.5 text-sm",
        size === "md" && "h-9 px-4 text-sm",
        size === "lg" && "h-11 px-[22px] text-base",
        solid && "bg-primary text-on-primary hover:brightness-110",
        variant === "outline" && "bg-surface text-fg shadow-[inset_0_0_0_1px_var(--line-strong)] hover:bg-surface-2",
        variant === "soft" && "bg-fill text-fg hover:bg-[color-mix(in_oklab,var(--fill)_140%,var(--fg)_6%)]",
        variant === "ghost" && "text-primary-ink hover:bg-primary/10",
        variant === "danger" && "bg-danger/10 text-danger hover:bg-danger/16",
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
  return <div className={cn("rounded-[var(--radius-panel)] bg-surface shadow-[var(--shadow-hairline)]", className)}>{children}</div>;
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
    el.style.setProperty("--ry", `${(x - 0.5) * 4}deg`);
    el.style.setProperty("--rx", `${(0.5 - y) * 4}deg`);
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
  "w-full rounded-[var(--radius-control)] border border-line-strong bg-surface text-sm text-fg outline-none transition-[border-color,box-shadow] placeholder:text-muted/70 hover:border-muted/60 focus:border-primary focus:ring-4 focus:ring-primary/25";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(fieldBase, "h-10 px-3.5", className)} {...rest} />;
});

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "min-h-24 px-3.5 py-2.5 leading-relaxed", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldBase, "select-apple h-10 pl-3.5", className)} {...rest}>
      {children}
    </select>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-sm font-medium text-fg">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "brand" | "success" | "warning" | "danger"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 text-xs leading-5 font-medium",
        tone === "neutral" && "bg-fill text-muted",
        tone === "brand" && "bg-primary/12 text-primary-ink",
        tone === "success" && "bg-success/14 text-success",
        tone === "warning" && "bg-warning/14 text-warning",
        tone === "danger" && "bg-danger/12 text-danger",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return <kbd className={cn("rounded-[5px] bg-fill px-1.5 font-sans text-xs leading-5 text-muted", className)}>{children}</kbd>;
}

// Interruptor do iOS: cápsula verde quando ligado, botão branco que desliza
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200", checked ? "bg-switch-on" : "bg-[color-mix(in_oklab,var(--fill)_100%,var(--line-strong)_60%)]")}
    >
      <span className={cn("absolute top-[2px] left-[2px] size-[22px] rounded-full bg-white shadow-[var(--shadow-thumb)] transition-transform duration-200", checked && "translate-x-[18px]")} />
    </button>
  );
}

// Seletor segmentado: o marcador branco desliza de um item para o outro
export function Tabs<T extends string>({ value, onChange, items, className }: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; icon?: ReactNode }[];
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("inline-flex max-w-full flex-wrap gap-0.5 rounded-[11px] bg-fill p-[3px]", className)} role="tablist">
      {items.map((it) => {
        const active = value === it.value;
        return (
          <button
            key={it.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={cn("relative inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3.5 text-sm whitespace-nowrap", active ? "font-medium text-fg" : "text-fg/75 hover:text-fg")}
          >
            {active && <motion.span layoutId={`tab-${id}`} transition={uiTransition} className="absolute inset-0 rounded-[8px] bg-thumb shadow-[var(--shadow-thumb)]" />}
            <span className="relative inline-flex items-center gap-1.5">
              {it.icon}
              {it.label}
            </span>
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-0 backdrop-blur-[6px] sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={cn("pop-in flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[22px] bg-surface shadow-[var(--shadow-float)] sm:rounded-[22px]", wide ? "sm:max-w-2xl" : "sm:max-w-md")}
      >
        <div className="flex items-center justify-between gap-4 px-6 pt-5 pb-3">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="flex size-7 shrink-0 items-center justify-center rounded-full bg-fill text-muted hover:text-fg" aria-label="Fechar">
            <X className="size-4" strokeWidth={2.4} />
          </button>
        </div>
        <div className="scroll-thin overflow-y-auto px-6 pt-1 pb-6">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[var(--radius-panel)] bg-surface px-6 py-14 text-center shadow-[var(--shadow-hairline)]">
      <div className="flex size-14 items-center justify-center rounded-full bg-fill text-muted [&_svg]:size-6">{icon}</div>
      <div>
        <p className="font-display text-xl font-bold">{title}</p>
        {text && <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1.5 text-sm font-medium text-muted">{eyebrow}</p>}
        <h1 className="reveal-mask font-display text-3xl font-bold md:text-4xl">{title}</h1>
        {subtitle && <p className="reveal-mask-2 mt-2.5 max-w-2xl text-base text-muted md:text-lg">{subtitle}</p>}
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

// Leitura: rótulo curto, número grande com algarismos tabulares e uma linha de contexto
export function Metric({ label, value, detail, className }: { label: string; value: ReactNode; detail?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular">{value}</p>
      {detail && <p className="mt-0.5 truncate text-sm text-muted">{detail}</p>}
    </div>
  );
}
