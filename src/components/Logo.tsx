import { Sparkles } from "lucide-react";
import { useApp } from "../state/app";
import { cn } from "../lib/utils";

export function Logo({ collapsed, className }: { collapsed?: boolean; className?: string }) {
  const { branding } = useApp();
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      {branding.logo_url ? (
        <img src={branding.logo_url} alt={branding.app_name} className="size-8 rounded-lg object-contain" />
      ) : (
        <div className="bg-brand flex size-8 items-center justify-center rounded-lg text-white">
          <Sparkles className="size-4" />
        </div>
      )}
      {!collapsed && <span className="font-display truncate text-lg font-bold tracking-tight">{branding.app_name}</span>}
    </div>
  );
}
