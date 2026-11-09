/* eslint-disable react-refresh/only-export-components -- arquivo de dados: o mapa TOOL_ICONS com os ícones */
import type { SVGProps } from "react";
import type { ToolId } from "../lib/types";

// Ícones próprios das 9 ferramentas (seção 12.2: é o que mais aparece no menu).
// Mesma linguagem em todos: grade de 24, traço de 1,5 px, cantos e pontas retos, como marcações
// de um instrumento. A cor vem de `currentColor`.

type P = SVGProps<SVGSVGElement>;

function Base({ children, ...p }: P) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...p}
    >
      {children}
    </svg>
  );
}

// Criativos: o anúncio com a marca de corte e o bloco de headline
const Criativos = (p: P) => (
  <Base {...p}>
    <path d="M4 6.5V20h13.5" />
    <rect x="7" y="3" width="13.5" height="13.5" />
    <path d="M10 7h7.5M10 9.5h4.5" />
    <path d="M7 16.5l4.5-4 3 2.5 2-1.6 3 2.6" />
  </Base>
);

// Carrosséis: três quadros em sequência, o primeiro inteiro
const Carrosseis = (p: P) => (
  <Base {...p}>
    <rect x="3" y="5" width="11" height="14" />
    <path d="M17 7v10M20.5 9v6" />
    <path d="M6 9h5M6 11.5h3" />
  </Base>
);

// Vídeos: quadro com as perfurações do filme e o play
const Videos = (p: P) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="14" />
    <path d="M3 8.5h2M3 12h2M3 15.5h2M19 8.5h2M19 12h2M19 15.5h2" />
    <path d="M10 9.2v5.6l4.6-2.8z" />
  </Base>
);

// Thumbnails: tela 16:9 com o texto grande da capa
const Thumbnails = (p: P) => (
  <Base {...p}>
    <rect x="2.5" y="5.5" width="19" height="13" />
    <path d="M5.5 9h8M5.5 12h5.5" strokeWidth={2.25} />
    <path d="M15.5 15.5l3-3" />
  </Base>
);

// Páginas: documento alto com o bloco do topo e o botão
const Paginas = (p: P) => (
  <Base {...p}>
    <rect x="5" y="2.5" width="14" height="19" />
    <path d="M5 8h14" />
    <path d="M8 11.5h8M8 14h5.5" />
    <rect x="8" y="16.5" width="5" height="2" />
  </Base>
);

// Robô de Copy: linhas de texto com o cursor
const Copies = (p: P) => (
  <Base {...p}>
    <path d="M3.5 6h13M3.5 10h10M3.5 14h7" />
    <path d="M18 9.5v10M16 9.5h4M16 19.5h4" />
  </Base>
);

// Influencer IA: rosto e ombros dentro do quadro de captura, com o nó do avatar
const Influencer = (p: P) => (
  <Base {...p}>
    <path d="M3 7.5V3h4.5M16.5 3H21v4.5M21 16.5V21h-4.5M7.5 21H3v-4.5" />
    <circle cx="12" cy="10" r="3" />
    <path d="M6.8 18.2c1-2.4 2.9-3.7 5.2-3.7s4.2 1.3 5.2 3.7" />
  </Base>
);

// Fotos Pro: a lente com as lâminas do diafragma
const Fotos = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5l3.6 6.3M20.3 10.5l-7.2.1M17.5 18.4l-3.7-6.2M8.4 19.7l3.5-6.3M3.7 13.5l7.2-.1M6.4 5.6l3.7 6.2" />
  </Base>
);

// Slides: tela de apresentação no tripé
const Slides = (p: P) => (
  <Base {...p}>
    <path d="M2.5 4.5h19" />
    <rect x="4" y="4.5" width="16" height="11" />
    <path d="M12 15.5v3M8.5 21l3.5-2.5 3.5 2.5" />
    <path d="M7.5 12.5l3-3 2 2 3.5-3.5" />
  </Base>
);

// Editor de Vídeo: película com o cursor da linha do tempo
const Editor = (p: P) => (
  <Base {...p}>
    <rect x="3" y="5" width="18" height="14" />
    <path d="M3 9h18M3 15h18M7 5v4M11 5v4M15 5v4M19 5v4M7 15v4M11 15v4M15 15v4M19 15v4" />
    <path d="M13 3v18" />
  </Base>
);

export const TOOL_ICONS: Record<ToolId, (p: P) => React.JSX.Element> = {
  criativos: Criativos,
  carrosseis: Carrosseis,
  videos: Videos,
  thumbnails: Thumbnails,
  paginas: Paginas,
  copies: Copies,
  influencer: Influencer,
  fotos: Fotos,
  slides: Slides,
  editor: Editor,
};
