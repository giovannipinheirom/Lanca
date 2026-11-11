import { describe, expect, it } from "vitest";
import { MAX_TABS, closeOthers, closeTab, emptyTabs, parseTabs, setTabTitle, visitTab } from "./tabs";

const paths = (s: { tabs: { path: string }[] }) => s.tabs.map((t) => t.path);

describe("abas", () => {
  it("cada tela nova vira uma aba, logo depois da ativa", () => {
    let s = visitTab(emptyTabs, "/");
    s = visitTab(s, "/radar");
    s = visitTab(s, "/");
    s = visitTab(s, "/criativos");
    expect(paths(s)).toEqual(["/", "/criativos", "/radar"]);
    expect(s.active).toBe("/criativos");
  });

  it("voltar a uma tela já aberta só foca a aba e guarda a busca", () => {
    let s = visitTab(emptyTabs, "/configuracoes");
    s = visitTab(s, "/radar");
    s = visitTab(s, "/configuracoes", "?aba=plano");
    expect(paths(s)).toEqual(["/configuracoes", "/radar"]);
    expect(s.active).toBe("/configuracoes");
    expect(s.tabs[0].search).toBe("?aba=plano");
  });

  it("passando do limite, fecha a aba usada há mais tempo", () => {
    let s = emptyTabs;
    for (let i = 0; i <= MAX_TABS; i++) s = visitTab(s, `/t${i}`);
    expect(s.tabs).toHaveLength(MAX_TABS);
    expect(paths(s)).not.toContain("/t0");
    expect(s.active).toBe(`/t${MAX_TABS}`);
  });

  it("fechar a ativa vai para a da direita; a última vai para a esquerda; sobra sempre uma", () => {
    let s = ["/", "/a", "/b"].reduce((acc, p) => visitTab(acc, p), emptyTabs);
    s = visitTab(s, "/a", "?x=1");
    const r1 = closeTab(s, "/a");
    expect(r1.next).toBe("/b");
    const r2 = closeTab(r1.state, "/b");
    expect(r2.next).toBe("/");
    const r3 = closeTab(r2.state, "/");
    expect(r3.state.tabs).toHaveLength(1);
    expect(r3.next).toBeNull();
  });

  it("fechar uma aba de fundo não muda a tela", () => {
    const s = ["/", "/a"].reduce((acc, p) => visitTab(acc, p), emptyTabs);
    const r = closeTab(s, "/");
    expect(r.next).toBeNull();
    expect(r.state.active).toBe("/a");
  });

  it("fechar as outras e dar nome à aba", () => {
    let s = ["/", "/a", "/ofertas/1"].reduce((acc, p) => visitTab(acc, p), emptyTabs);
    s = setTabTitle(s, "/ofertas/1", "Chá detox");
    expect(s.tabs.find((t) => t.path === "/ofertas/1")?.title).toBe("Chá detox");
    expect(paths(closeOthers(s, "/a"))).toEqual(["/a"]);
  });

  it("dado salvo quebrado ou estranho vira lista vazia ou é filtrado", () => {
    expect(parseTabs("{oops")).toEqual(emptyTabs);
    expect(parseTabs(null)).toEqual(emptyTabs);
    const s = parseTabs(JSON.stringify({ tabs: [{ path: "/a", search: "", used: 3 }, { path: "http://mal" }, 7], active: "/zzz" }));
    expect(paths(s)).toEqual(["/a"]);
    expect(s.active).toBe("/a");
    expect(s.clock).toBe(3);
  });
});
