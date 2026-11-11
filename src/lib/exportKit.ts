// Exportar sem prender (estudo de caso de 11/11/2026): tudo o que o cliente faz no app sai em arquivo comum
// (CSV, TXT, Markdown, PNG, MP4, HTML) para usar no Meta, no Canva, na Kiwify ou em qualquer outro lugar.
// As funções puras montam o conteúdo (testadas em exportKit.test.ts); downloadZip e downloadText baixam.
import { DNA_FIELDS, AWARENESS, phaseLabel } from "./offerMethod";
import { radarWhy, type RadarOffer, type RadarSeries } from "./radar";
import type { CopyResult, Generation, Offer } from "./types";

export function slug(text: string, fallback = "arquivo") {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || fallback;
}

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Radar em CSV (abre no Excel e no Google Planilhas), com a leitura e os motivos de cada oferta. */
export function radarCsv(offers: RadarOffer[], series?: RadarSeries): string {
  const byKey = new Map(series?.lines.map((l) => [l.key, l.points]) ?? []);
  const head = ["oferta", "anunciante", "nicho", "anuncios_ativos", "variacao", "variacao_pct", "variantes_14d", "familias_vivas", "idade_dias", "preco", "nova", "sumiu", "leitura", "motivos", "ultima_data", "link_biblioteca"];
  const rows = offers.map((o) => {
    const why = radarWhy(o, byKey.get(o.offer_key) ?? []);
    return [
      o.oferta, o.anunciante, o.nicho, o.anuncios_ativos, o.variacao, o.variacao_pct == null ? null : Math.round(o.variacao_pct * 10) / 10,
      o.variantes_14d, o.familias_vivas, o.idade_dias, o.preco, o.nova ? "sim" : "não", o.sumiu ? "sim" : "não",
      why.verdict, why.reasons.map((r) => `${r.kind === "hipotese" ? "hipótese" : r.kind}: ${r.text}`).join(" | "), o.ultima_data, o.link_ad_library,
    ].map(csvCell).join(",");
  });
  // BOM para o Excel reconhecer os acentos
  return "﻿" + [head.join(","), ...rows].join("\n");
}

/** Ficha da oferta em Markdown: DNA, consciência, tom e economia. */
export function offerMarkdown(o: Offer): string {
  const dna = o.dna ?? {};
  const lines = [`# ${o.nome}`, "", `Fase: ${phaseLabel(o.fase)}`, ""];
  if (o.radar_ref) lines.push(`Referência do radar: ${String((o.radar_ref as { oferta?: string }).oferta ?? "")} ${String((o.radar_ref as { link_ad_library?: string }).link_ad_library ?? "")}`.trim(), "");
  lines.push("## DNA da oferta", "");
  for (const f of DNA_FIELDS) {
    const v = String(dna[f.key] ?? "").trim();
    if (v) lines.push(`**${f.label}:** ${v}`, "");
  }
  const consc = AWARENESS.find((a) => a.id === dna.consciencia)?.label;
  if (consc) lines.push(`**Nível de consciência:** ${consc}`, "");
  if (dna.tom) lines.push(`**Tom:** ${dna.tom}`, "");
  const eco = Object.entries(o.economics ?? {}).filter(([, v]) => v != null && v !== "");
  if (eco.length) {
    lines.push("## Economia", "");
    for (const [k, v] of eco) lines.push(`- ${k}: ${v}`);
    lines.push("");
  }
  return lines.join("\n").trimEnd() + "\n";
}

/** Copy pronta para os campos do Gerenciador de Anúncios do Meta. */
export function metaAdText(r: Pick<CopyResult, "main" | "variations" | "headlines">): string {
  const clean = (t: string) => t.replace(/\*\*/g, "");
  const parts = [`TEXTO PRINCIPAL\n${clean(r.main)}`];
  r.variations.forEach((v, i) => parts.push(`TEXTO PRINCIPAL ${i + 2} (${clean(v.label)})\n${clean(v.text)}`));
  r.headlines.forEach((h, i) => parts.push(`TÍTULO ${i + 1}\n${clean(h.headline)}${h.subheadline ? `\n\nDESCRIÇÃO ${i + 1}\n${clean(h.subheadline)}` : ""}`));
  return parts.join("\n\n");
}

export type KitFile = { name: string; text: string } | { name: string; url: string };

const EXT: Record<string, string> = { image: "png", video: "mp4", carousel: "png", slides: "pdf", page: "html", text: "txt" };

/** Quais arquivos saem de cada geração: texto vira .txt, imagem/vídeo/PDF vão pelo link. Nomes sem repetir. */
export function generationFiles(gens: Generation[], folder = ""): KitFile[] {
  const used = new Set<string>();
  const unique = (base: string, ext: string) => {
    let name = `${folder}${base}.${ext}`;
    for (let n = 2; used.has(name); n++) name = `${folder}${base}-${n}.${ext}`;
    used.add(name);
    return name;
  };
  const out: KitFile[] = [];
  for (const g of gens) {
    const base = `${g.tool_id}-${slug(g.title || g.id.slice(0, 8))}`;
    const main = typeof g.content?.main === "string" ? (g.content as unknown as CopyResult) : null;
    if (main) {
      out.push({ name: unique(base, "txt"), text: metaAdText({ main: main.main, variations: main.variations ?? [], headlines: main.headlines ?? [] }) });
    } else if (g.file_url) {
      const jpg = /^data:image\/jpeg|\.jpe?g($|\?)/.test(g.file_url);
      out.push({ name: unique(base, jpg ? "jpg" : EXT[g.kind] ?? "bin"), url: g.file_url });
    }
  }
  return out;
}

/** Monta um .zip no navegador e baixa. Arquivo que não baixar vira um aviso dentro do zip, sem travar o resto. */
export async function downloadZip(name: string, files: KitFile[]) {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const failed: string[] = [];
  await Promise.all(files.map(async (f) => {
    if ("text" in f) { zip.file(f.name, f.text); return; }
    try {
      const res = await fetch(f.url);
      if (!res.ok) throw new Error(String(res.status));
      zip.file(f.name, await res.blob());
    } catch {
      failed.push(`${f.name}: ${f.url}`);
    }
  }));
  if (failed.length) zip.file("LEIA-ME-arquivos-que-faltaram.txt", `Estes arquivos não puderam ser baixados agora; abra os links:\n\n${failed.join("\n")}\n`);
  const blob = await zip.generateAsync({ type: "blob" });
  saveBlob(blob, `${slug(name)}.zip`);
  return { failed: failed.length };
}

export function downloadText(name: string, text: string, type = "text/plain;charset=utf-8") {
  saveBlob(new Blob([text], { type }), name);
}

function saveBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
