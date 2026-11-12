import { describe, expect, it } from "vitest";
import { parseAttribution } from "./attribution";

describe("origem do cadastro", () => {
  it("lê UTM e fbclid e guarda a página de entrada", () => {
    expect(parseAttribution("?utm_source=meta&utm_campaign=radar-47&fbclid=abc&x=1", "/oferta")).toEqual({ utm_source: "meta", utm_campaign: "radar-47", fbclid: "abc", landing: "/oferta" });
  });
  it("sem UTM, nada (nem a página)", () => {
    expect(parseAttribution("?x=1", "/oferta")).toEqual({});
  });
  it("corta valores enormes", () => {
    expect(parseAttribution(`?utm_term=${"a".repeat(500)}`).utm_term).toHaveLength(200);
  });
});
