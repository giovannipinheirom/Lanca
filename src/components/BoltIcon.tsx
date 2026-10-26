// Raio da marca Lança (mesmo desenho do favicon em index.html e de public/apple-touch-icon.png)
export const BOLT_POINTS = "230,0 230,207 352,207 121,533 121,407 169,407 230,322 0,322";

export function BoltIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 352 533" className={className} fill="currentColor" aria-hidden="true">
      <polygon points={BOLT_POINTS} />
    </svg>
  );
}
