// Linha pequena com o histórico de uma série (anúncios por leitura); quebra onde não houve leitura
export function MiniSpark({ points, hot, width = 96, height = 28 }: { points: (number | null)[]; hot?: boolean; width?: number; height?: number }) {
  const vals = points.filter((v): v is number => v != null);
  if (vals.length < 2) return <svg width={width} height={height} aria-hidden="true"><line x1="0" x2={width} y1={height / 2} y2={height / 2} stroke="var(--line-strong)" strokeDasharray="1 4" /></svg>;
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const span = max - min || 1;
  const step = (width - 6) / Math.max(1, points.length - 1);
  const segs: string[] = [];
  let cur: string[] = [];
  points.forEach((v, i) => {
    if (v == null) { if (cur.length) segs.push(cur.join(" ")); cur = []; return; }
    cur.push(`${(3 + i * step).toFixed(1)},${(3 + (height - 6) * (1 - (v - min) / span)).toFixed(1)}`);
  });
  if (cur.length) segs.push(cur.join(" "));
  return (
    <svg width={width} height={height} aria-hidden="true" className="shrink-0">
      {segs.map((sg, i) => <polyline key={i} points={sg} fill="none" stroke={hot ? "var(--primary)" : "var(--fg)"} strokeOpacity={hot ? 1 : 0.55} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />)}
    </svg>
  );
}
