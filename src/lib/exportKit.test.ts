import { describe, expect, it } from "vitest";
import { generationFiles, metaAdText, offerMarkdown, radarCsv, slug } from "./exportKit";
import type { Generation, Offer } from "./types";
import type { RadarOffer } from "./radar";

const offer: RadarOffer = {
  offer_key: "1:guia", oferta: "Guia, \"calmo\"", anunciante: "Mãe Serena", page_id: "1", nicho: "ansiedade", link_ad_library: "https://www.facebook.com/ads/library/?id=1",
  ultima_data: "2026-11-09", anuncios_ativos: 58, familias_vivas: 4, variantes_14d: 21, idade_dias: 31, preco: 14.9,
  anterior_data: "2026-11-05", anterior_ativos: 38, variacao: 20, variacao_pct: 52.63, primeira_data: "2026-11-02", nova: false, sumiu: false,
};

const gen = (g: Partial<Generation>): Generation => ({
  id: "abcdef12-0000", user_id: "u", tool_id: "criativos", title: "Criativo", kind: "image", file_url: null, thumb_url: null,
  mode: "plan", credits_spent: 1, saved: true, hidden: false, created_at: "2026-11-10", ...g,
});

describe("exportar sem prender", () => {
  it("slug sem acento nem espaço", () => {
    expect(slug("Calendário 2027 da Professora!")).toBe("calendario-2027-da-professora");
    expect(slug("***")).toBe("arquivo");
  });

  it("radar em CSV com BOM, aspas escapadas e a leitura", () => {
    const csv = radarCsv([offer], { dates: ["a", "b", "c"], lines: [{ key: "1:guia", oferta: "", anunciante: "", points: [10, 38, 58] }] });
    expect(csv.startsWith("﻿oferta,anunciante")).toBe(true);
    const row = csv.split("\n")[1];
    expect(row.startsWith('"Guia, ""calmo""",Mãe Serena,ansiedade,58,20,52.6')).toBe(true);
    expect(row).toContain("Vale olhar agora");
    expect(row).toContain("fato: Subiu em 2 leituras seguidas");
  });

  it("copy no formato dos campos do Meta, sem negrito", () => {
    const t = metaAdText({ main: "**Oi** você", variations: [{ label: "Variação A", text: "Outra" }], headlines: [{ headline: "Título", subheadline: "Sub" }] });
    expect(t).toBe("TEXTO PRINCIPAL\nOi você\n\nTEXTO PRINCIPAL 2 (Variação A)\nOutra\n\nTÍTULO 1\nTítulo\n\nDESCRIÇÃO 1\nSub");
  });

  it("cada geração vira um arquivo, sem nome repetido", () => {
    const files = generationFiles([
      gen({ file_url: "https://x/a.png" }),
      gen({ file_url: "https://x/b.jpg" }),
      gen({ tool_id: "videos", kind: "video", title: "Vídeo 1", file_url: "https://x/v" }),
      gen({ tool_id: "copies", kind: "text", title: "Copy H1", content: { main: "Texto", variations: [], headlines: [] } }),
      gen({ title: "Sem arquivo" }),
    ], "kit/");
    expect(files.map((f) => f.name)).toEqual(["kit/criativos-criativo.png", "kit/criativos-criativo.jpg", "kit/videos-video-1.mp4", "kit/copies-copy-h1.txt"]);
    expect("text" in files[3] && files[3].text).toBe("TEXTO PRINCIPAL\nTexto");
  });

  it("ficha da oferta em Markdown só com o que foi preenchido", () => {
    const md = offerMarkdown({
      id: "o", user_id: "u", nome: "Calendário 2027", fase: "modelagem", origem: "zero", radar_ref: null,
      dna: { promessa: "O ano planejado numa tarde", voz: "Oi, prof!", tom: "Direto" }, economics: { preco: 27 } as Offer["economics"],
      prelaunch: {} as Offer["prelaunch"], archived_at: null, created_at: "", updated_at: "",
    });
    expect(md).toContain("# Calendário 2027");
    expect(md).toContain("**Promessa:** O ano planejado numa tarde");
    expect(md).toContain("**Sua voz:** Oi, prof!");
    expect(md).toContain("**Tom:** Direto");
    expect(md).toContain("- preco: 27");
    expect(md).not.toContain("**Avatar:**");
  });
});
