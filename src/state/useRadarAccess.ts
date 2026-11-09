import { useApp } from "./appContext";

/** Mesma regra de has_radar() no banco: admin, ou cliente ativo num plano com radar. */
export function useRadarAccess() {
  const { plan, profile } = useApp();
  return profile?.role === "admin" || (!!plan?.radar && profile?.status === "active");
}
