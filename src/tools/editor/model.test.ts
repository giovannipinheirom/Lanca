import { describe, expect, it } from "vitest";
import {
  addAudio, addText, appendClip, clipLen, clipStarts, dropIndex, EMPTY_PROJECT, exportSize, fitRect, fmtTime, locate,
  moveClip, moveTimed, projectLen, removeItem, snap, splitAt, trimAudio, trimClip, trimText, type Media, type Project,
} from "./model";

const vid = (id: string, duration: number): Media => ({ id, kind: "video", name: id, url: "", duration, width: 1080, height: 1920 });
const img: Media = { id: "img", kind: "image", name: "img", url: "", duration: 0, width: 1080, height: 1080 };
const song: Media = { id: "song", kind: "audio", name: "song", url: "", duration: 30, width: 0, height: 0 };

function base(): Project {
  let p = appendClip(EMPTY_PROJECT, vid("a", 4));
  p = appendClip(p, img);
  p = appendClip(p, vid("b", 6));
  return p;
}

describe("linha do tempo", () => {
  it("trechos ficam em sequência; imagem entra com 3 s", () => {
    const p = base();
    expect(clipStarts(p)).toEqual([0, 4, 7]);
    expect(projectLen(p)).toBe(13);
  });

  it("locate acha o trecho e o tempo dentro do arquivo, inclusive com velocidade", () => {
    let p = base();
    expect(locate(p, 5)?.index).toBe(1);
    expect(locate(p, 8)?.mediaTime).toBe(1);
    p = { ...p, clips: p.clips.map((c, i) => (i === 0 ? { ...c, speed: 2 } : c)) };
    expect(clipLen(p.clips[0])).toBe(2);
    expect(locate(p, 1)?.mediaTime).toBe(2);
    expect(locate(p, 13 - 2)?.index).toBe(2);
    expect(locate(p, 99)).toBeNull();
  });

  it("dividir parte o trecho sob o cursor em dois que somam o original", () => {
    const p = splitAt(base(), 2.5);
    expect(p.clips).toHaveLength(4);
    expect(p.clips[0].out).toBe(2.5);
    expect(p.clips[1].in).toBe(2.5);
    expect(projectLen(p)).toBe(13);
    // perto demais da borda: não divide
    expect(splitAt(base(), 0.1).clips).toHaveLength(3);
  });

  it("dividir texto e áudio selecionados", () => {
    let p = addText(base(), "titulo", 1);
    const t = p.texts[0];
    p = splitAt(p, 2, t.id);
    expect(p.texts.map((x) => [x.start, x.duration])).toEqual([[1, 1], [2, 2]]);
    p = addAudio(p, song, 0);
    p = splitAt(p, 10, p.audio[0].id);
    expect(p.audio.map((a) => [a.start, a.in, a.out])).toEqual([[0, 0, 10], [10, 10, 30]]);
  });

  it("aparar respeita o arquivo e o mínimo", () => {
    let p = base();
    const id = p.clips[0].id;
    p = trimClip(p, id, "end", 10, 4);
    expect(p.clips[0].out).toBe(4);
    p = trimClip(p, id, "start", 3.95, 4);
    expect(p.clips[0].in).toBeCloseTo(3.8);
    p = trimClip(p, id, "start", -10, 4);
    expect(p.clips[0].in).toBe(0);
    const imgId = p.clips[1].id;
    p = trimClip(p, imgId, "end", 100, 0);
    expect(p.clips[1].out).toBe(60);
  });

  it("mover trecho e calcular onde ele cai", () => {
    const p = base();
    const moved = moveClip(p, p.clips[0].id, 2);
    expect(moved.clips.map((c) => c.mediaId)).toEqual(["img", "b", "a"]);
    expect(dropIndex(p, p.clips[0].id, 0.5)).toBe(0);
    expect(dropIndex(p, p.clips[0].id, 2.0)).toBe(1);
    expect(dropIndex(p, p.clips[0].id, 99)).toBe(2);
  });

  it("textos e áudio se movem e aparam sem ir para antes do zero", () => {
    let p = addText(base(), "legenda", 2);
    const id = p.texts[0].id;
    p = moveTimed(p, id, -5);
    expect(p.texts[0].start).toBe(0);
    p = trimText(p, id, "end", -10);
    expect(p.texts[0].duration).toBe(0.2);
    p = trimText(p, id, "end", 2);
    p = trimText(p, id, "start", 1);
    expect(p.texts[0]).toMatchObject({ start: 1, duration: 1.2 });
    p = addAudio(p, song, 2);
    const aid = p.audio[0].id;
    p = trimAudio(p, aid, "start", -5, 30);
    expect(p.audio[0]).toMatchObject({ start: 2, in: 0 });
    p = trimAudio(p, aid, "start", 4, 30);
    expect(p.audio[0]).toMatchObject({ start: 6, in: 4 });
    p = trimAudio(p, aid, "end", 50, 30);
    expect(p.audio[0].out).toBe(30);
  });

  it("excluir tira de qualquer faixa", () => {
    let p = addText(base(), "cta", 0);
    p = removeItem(p, p.texts[0].id);
    p = removeItem(p, p.clips[0].id);
    expect(p.texts).toHaveLength(0);
    expect(p.clips).toHaveLength(2);
  });
});

describe("utilidades", () => {
  it("encaixe só quando perto", () => {
    expect(snap(4.05, [0, 4, 7], 0.1)).toBe(4);
    expect(snap(4.5, [0, 4, 7], 0.1)).toBe(4.5);
  });
  it("formato de tempo", () => {
    expect(fmtTime(0)).toBe("0:00,0");
    expect(fmtTime(65.27)).toBe("1:05,3");
  });
  it("tamanho de exportação com lado maior de 1280 e números pares", () => {
    expect(exportSize("9:16")).toEqual({ w: 720, h: 1280 });
    expect(exportSize("16:9")).toEqual({ w: 1280, h: 720 });
    expect(exportSize("4:5")).toEqual({ w: 1024, h: 1280 });
  });
  it("preencher corta, caber deixa barra", () => {
    expect(fitRect(1920, 1080, 1080, 1920, "cover")).toMatchObject({ h: 1920 });
    expect(fitRect(1920, 1080, 1080, 1920, "contain")).toMatchObject({ w: 1080 });
  });
});
