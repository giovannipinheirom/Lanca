import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MiningChartCard } from "./MiningChart";
import { CX0, CW, headAt, M_SERIES, mineReveal, seg } from "./miningData";

// Herói da landing (pedido de 13/11/2026): igual à primeira cena do vídeo, a mineração lendo leitura a leitura,
// com a varredura, as etiquetas e a câmera que aproxima da oferta que lidera e depois abre de novo. O cartão é
// desenhado no tamanho do vídeo e escalado para a largura disponível. Com "menos movimento", fica parado no fim.

const CARD_W = CX0 + CW + 240; // svg + etiquetas à direita + padding e borda (a largura do cartão no vídeo)
const CARD_H = 506;
const PAD = 25; // padding + borda
const HEADER = 32; // linha "Anúncios ativos por mineração" + margem
const DUR = 7; // segundos, como a cena do vídeo
const HOLD = 2; // pausa no fim antes de recomeçar

export function HeroRadar({ reduced }: { reduced: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  const [p, setP] = useState(reduced ? 1 : 0);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / CARD_W);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (reduced) { setP(1); return; }
    let raf = 0;
    let start = performance.now();
    const tick = (now: number) => {
      if (document.hidden) { start = now; raf = requestAnimationFrame(tick); return; }
      const t = (now - start) / 1000;
      if (t > DUR + HOLD) start = now;
      setP(Math.min(1, t / DUR));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  // Câmera da cena do vídeo: aproxima na ponta da linha que lidera enquanto ela sobe, depois abre
  const h = headAt(M_SERIES[0].pts, mineReveal(p));
  const z = 1 + 0.95 * seg(p, 0.08, 0.42) - 0.95 * seg(p, 0.8, 0.97);

  return (
    <figure className="m-0">
      <div ref={box} className="relative w-full overflow-hidden rounded-2xl" style={{ height: CARD_H * scale }} role="img"
        aria-label="Gráfico ilustrativo da mineração: anúncios ativos por leitura; o calendário escolar sobe a cada leitura e a dieta low carb cai.">
        <div aria-hidden="true" className="absolute top-0 left-0 origin-top-left" style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})` }}>
          <div className="h-full w-full" style={{ transformOrigin: `${PAD + h.x}px ${PAD + HEADER + h.y}px`, transform: `scale(${z.toFixed(4)})` }}>
            <MiningChartCard p={p} className="h-full" />
          </div>
        </div>
      </div>
      {/* O mecanismo, dito uma vez e com etiqueta de hipótese (ajuste de 13/11/2026): o sinal de escala, sem nome */}
      <figcaption className="mt-4 text-center">
        <p className="text-base text-fg">Quem mantém mais anúncios no ar a cada semana está, provavelmente, vendendo.</p>
        <p className="mt-1 text-xs text-muted">Hipótese, não prova de venda. Gráfico ilustrativo: anúncios ativos por leitura, segunda e quinta.</p>
      </figcaption>
    </figure>
  );
}
