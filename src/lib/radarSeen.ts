// Última mineração que a pessoa já viu (por navegador): o sino do topo acende quando chega uma leitura nova.
const KEY = "lanca-radar-visto";

export function radarSeen(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function markRadarSeen(date: string) {
  try { if ((localStorage.getItem(KEY) ?? "") < date) localStorage.setItem(KEY, date); } catch { /* sem armazenamento */ }
}

/** Há mineração nova desde a última visita ao radar? (pura, testada) */
export function hasNewReading(lastDate: string | null | undefined, seen: string | null) {
  return !!lastDate && (!seen || lastDate > seen);
}
