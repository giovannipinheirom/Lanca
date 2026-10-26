import { useApp } from "../state/app";
import { cn } from "../lib/utils";
import { BoltIcon } from "./BoltIcon";

// Marca sem logo enviado: o raio branco no quadrado preto (o mesmo ícone do site)
export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={cn("flex size-8 items-center justify-center rounded-lg bg-neutral-950 text-white ring-1 ring-white/10", className)}>
      <BoltIcon className="h-[55%] w-auto" />
    </div>
  );
}

export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  const { branding } = useApp();
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {branding.logo_url ? (
        <img src={branding.logo_url} alt={branding.app_name} className="size-8 rounded-lg object-contain" />
      ) : (
        <BrandMark />
      )}
      {!collapsed && <span className="font-display truncate text-lg font-bold tracking-tight">{branding.app_name}</span>}
    </div>
  );
}
