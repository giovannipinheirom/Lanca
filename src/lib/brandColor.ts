// Cor da marca (white label) em código puro: texto sobre ela e a versão dela para o tema escuro.

const HEX = /^#?([0-9a-f]{6})$/i;

function rgb(hex: string): [number, number, number] | null {
  const m = HEX.exec(hex.trim());
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) as [number, number, number] : null;
}

// Luminância relativa (WCAG)
export function luminance(hex: string): number | null {
  const c = rgb(hex);
  if (!c) return null;
  const lin = (v: number) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
}

export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// Texto sobre a cor de destaque: quase preto ou branco, o que der mais contraste
export function onColor(hex: string): string {
  const L = luminance(hex);
  if (L === null) return "#ffffff";
  return contrast(L, luminance("#1d1d1f")!) > contrast(L, 1) ? "#1d1d1f" : "#ffffff";
}

// No tema escuro (fundo preto) uma marca escura some: botão preto no preto, link cinza no preto. Clareia a cor,
// mantendo o tom, até ter contraste 4,5 com o fundo. Cores que já passam de 3:1 (o mínimo para botões e ícones)
// voltam iguais, como o azul de fábrica.
export function darkVariant(hex: string): string {
  const c = rgb(hex);
  if (!c) return hex;
  const L = luminance(hex)!;
  if (contrast(L, 0) >= 3) return hex.trim().toLowerCase();
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const mixed = "#" + c.map((v) => Math.round(v + (255 - v) * t).toString(16).padStart(2, "0")).join("");
    if (contrast(luminance(mixed)!, 0) >= 4.5) return mixed;
  }
  return "#ffffff";
}
