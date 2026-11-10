import { useApp } from "../state/appContext";
import { cn } from "../lib/utils";
import { BoltIcon } from "./BoltIcon";

// Marca sem logo enviado: o raio num ícone de cantos contínuos, como um ícone de app
export function BrandMark({ className }: { className?: string }) {
  return (
    <div className={cn("relative flex size-8 items-center justify-center overflow-hidden rounded-[27%] bg-gradient-to-b from-[#3a3a3c] to-[#000000] text-white", className)}>
      <BoltIcon className="h-[52%] w-auto" />
    </div>
  );
}

export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  const { branding } = useApp();
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      {branding.logo_url ? (
        <img src={branding.logo_url} alt={branding.app_name} className="size-8 rounded-[27%] object-contain" />
      ) : (
        <BrandMark />
      )}
      {!collapsed && <span className="truncate font-display text-xl font-bold">{branding.app_name}</span>}
    </div>
  );
}
