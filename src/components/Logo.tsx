import { useApp } from "../state/appContext";
import { cn } from "../lib/utils";
import { BoltIcon } from "./BoltIcon";

// Marca sem logo enviado: o raio no quadrado grafite (o mesmo ícone do site), com o fio de sinal embaixo
export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={cn("relative flex size-8 items-center justify-center overflow-hidden rounded-[var(--radius-control)] bg-[#0e0e0c] text-[#f1efe9] ring-1 ring-line", className)}>
      <BoltIcon className="h-[52%] w-auto" />
      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-primary" />
    </div>
  );
}

export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  const { branding } = useApp();
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      {branding.logo_url ? (
        <img src={branding.logo_url} alt={branding.app_name} className="size-8 rounded-[var(--radius-control)] object-contain" />
      ) : (
        <BrandMark />
      )}
      {!collapsed && <span className="truncate font-display text-lg font-bold">{branding.app_name}</span>}
    </div>
  );
}
