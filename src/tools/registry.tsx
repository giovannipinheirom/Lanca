import type { ComponentType } from "react";
import type { ToolId } from "../lib/types";
import { TemplateGallery } from "../components/TemplateGallery";
import CriativosCreate from "./criativos/CriativosCreate";
import ThumbnailsCreate from "./thumbnails/ThumbnailsCreate";
import { PhotoStyleGallery } from "./fotos/PhotoStyleGallery";
import CopiesCreate from "./copies/CopiesCreate";
import CopiesHistory from "./copies/CopiesHistory";
import PaginasCreate from "./paginas/PaginasCreate";
import { PageTemplateGallery } from "./paginas/PageTemplateGallery";
import CarrosseisCreate from "./carrosseis/CarrosseisCreate";
import VideosCreate from "./videos/VideosCreate";
import { CarouselTemplateGallery } from "./carrosseis/CarouselTemplateGallery";
import type { ToolViewProps } from "./types";
import { FotosGated, InfluencerGated } from "./gated";
import EditorCreate from "./editor/EditorCreate";

// Telas próprias de cada ferramenta. Ferramentas sem entrada aqui
// mostram o aviso "em construção" da fase delas.
// Library troca a aba Biblioteca padrão (ex.: Histórico de copies); labels renomeia as abas.
export const TOOL_VIEWS: Partial<Record<ToolId, {
  Create: ComponentType<ToolViewProps>;
  Models?: ComponentType<ToolViewProps>;
  Library?: ComponentType<ToolViewProps>;
  labels?: { criar?: string; modelos?: string; biblioteca?: string };
  noLibrary?: boolean; // esconde a aba Biblioteca (ex.: Páginas tem "Minhas páginas" na aba Criar)
}>> = {
  criativos: {
    Create: CriativosCreate,
    Models: (p) => <TemplateGallery tool="criativos" {...p} />,
  },
  thumbnails: {
    Create: ThumbnailsCreate,
  },
  fotos: {
    Create: FotosGated,
    Models: PhotoStyleGallery,
  },
  copies: {
    Create: CopiesCreate,
    Library: CopiesHistory,
    labels: { criar: "Criar Copy", biblioteca: "Histórico" },
  },
  paginas: {
    Create: PaginasCreate,
    Models: PageTemplateGallery,
    labels: { criar: "Minhas páginas", modelos: "Templates" },
    noLibrary: true,
  },
  influencer: {
    Create: InfluencerGated,
    noLibrary: true,
  },
  videos: {
    Create: VideosCreate,
    noLibrary: true,
  },
  carrosseis: {
    Create: CarrosseisCreate,
    Models: CarouselTemplateGallery,
    labels: { criar: "Meus carrosséis", modelos: "Templates" },
    noLibrary: true,
  },
  // Editor de vídeo no navegador: uma tela só, sem modelos nem biblioteca própria
  editor: {
    Create: EditorCreate,
    labels: { criar: "Editar" },
    noLibrary: true,
  },
  // Slides usam o mesmo motor dos carrosséis, em 16:9
  slides: {
    Create: (p) => <CarrosseisCreate {...p} kind="slides" />,
    Models: (p) => <CarouselTemplateGallery {...p} kind="slides" />,
    labels: { criar: "Minhas apresentações", modelos: "Templates" },
    noLibrary: true,
  },
};
