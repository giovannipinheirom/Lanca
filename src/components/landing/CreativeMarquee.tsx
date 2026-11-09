import { cn } from "../../lib/utils";

// Carrossel infinito de criativos gerados na plataforma (imagens reais enviadas pelo Giovanni em 09/11/2026).
// Só CSS (transform), pausa ao passar o mouse; com "menos movimento" vira uma faixa que se rola com o dedo.
const CREATIVES: { src: string; alt: string }[] = [
  { src: "/landing/criativos/protetor-solar.jpg", alt: "Anúncio de protetor solar em painel de metrô" },
  { src: "/landing/criativos/instagram-nao-funciona.jpg", alt: "Post com bilhete no para-brisa: o Instagram já não funciona mais" },
  { src: "/landing/criativos/vida-saudavel.jpg", alt: "Story verde: vida profissional contra vida saudável" },
  { src: "/landing/criativos/5-perguntas.jpg", alt: "Post com notebook: 5 perguntas antes de apertar compartilhar" },
  { src: "/landing/criativos/quanto-dinheiro.jpg", alt: "Post com papel rasgado mostrando uma cédula: quanto dinheiro você está perdendo" },
  { src: "/landing/criativos/preco-valor.jpg", alt: "Post com celular amarelo: o problema não é o preço" },
  { src: "/landing/criativos/financas.jpg", alt: "Post verde-limão com cédulas de dólar" },
];

export function CreativeMarquee({ reduced }: { reduced: boolean }) {
  const list = reduced ? CREATIVES : [...CREATIVES, ...CREATIVES];
  return (
    <div className={cn("group relative", reduced ? "overflow-x-auto" : "overflow-hidden")}>
      {!reduced && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-bg to-transparent" />
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-bg to-transparent" />
        </>
      )}
      <ul className={cn("flex w-max gap-3 py-2 sm:gap-5", !reduced && "animate-[lanca-marquee_60s_linear_infinite] group-hover:[animation-play-state:paused]")}>
        {list.map((c, i) => (
          <li key={i} aria-hidden={i >= CREATIVES.length ? true : undefined} className="shrink-0">
            <img
              src={c.src}
              alt={i >= CREATIVES.length ? "" : c.alt}
              loading="lazy"
              decoding="async"
              className="h-[260px] w-auto rounded-2xl sm:h-[320px] border border-line object-cover shadow-[0_20px_50px_-30px_rgba(14,14,12,0.45)] md:h-[420px]"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
