import { describe, expect, it } from "vitest";
import { findGeneric } from "./genericity";

describe("detector de frase pronta", () => {
  it("acha as frases prontas na ordem do texto, uma vez cada", () => {
    const hits = findGeneric("Chegou a hora de transformar sua vida com um método incrível. Incrível mesmo!");
    expect(hits.map((h) => h.phrase)).toEqual(["Chegou a hora", "transformar sua vida", "incrível"]);
    expect(hits.every((h) => h.tip.length > 0)).toBe(true);
  });

  it("pega promessa de resultado, proibida no Meta", () => {
    expect(findGeneric("Resultados garantidos em 7 dias")[0].phrase).toBe("Resultados garantidos");
  });

  it("texto concreto passa limpo", () => {
    expect(findGeneric("Férias chegando e o calendário de 2027 ainda em branco? Doze meses prontos, um tema por mês.")).toEqual([]);
  });

  it("não confunde palavra dentro de outra", () => {
    expect(findGeneric("A jornadas de trabalho? Não. Mergulhei nos dados.")).toEqual([]);
  });
});
