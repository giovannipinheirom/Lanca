import { describe, expect, it } from "vitest";
import { LANDING_DEFAULTS, creditExamples, creditExamplesText, creditNote, landingPlans, withDefaults } from "./landing";

const plans = [
  { id: "free", name: "Grátis", price_cents: 0, active: true },
  { id: "basico", name: "Básico", price_cents: 5900, active: true },
  { id: "profissional", name: "Profissional", price_cents: 11900, active: true },
  { id: "premium", name: "Premium", price_cents: 17900, active: true },
  { id: "pro", name: "Pro", price_cents: 19700, active: true },
];

describe("landingPlans", () => {
  it("mostra só o Essencial e o plano principal por padrão", () => {
    const out = landingPlans(plans, LANDING_DEFAULTS);
    expect(out.map((p) => [p.id, p.name])).toEqual([["basico", "Essencial"], ["premium", "Premium"]]);
  });

  it("respeita a ordem escolhida e ignora planos inativos, grátis ou inexistentes", () => {
    const list = [...plans, { id: "velho", name: "Velho", price_cents: 999, active: false }];
    const out = landingPlans(list, { plan_ids: ["pro", "velho", "free", "sumiu", "premium"], plan_labels: {} });
    expect(out.map((p) => p.id)).toEqual(["pro", "premium"]);
  });

  it("sem nenhum escolhido válido, mostra todos os pagos por preço", () => {
    const out = landingPlans(plans, { plan_ids: ["sumiu"], plan_labels: { pro: "  " } });
    expect(out.map((p) => p.id)).toEqual(["basico", "profissional", "premium", "pro"]);
    expect(out.at(-1)?.name).toBe("Pro");
  });

  it("landing salva antes da mudança recebe os planos padrão", () => {
    const c = withDefaults({ headline: "Outra" });
    expect(c.plan_ids).toEqual(["basico", "premium"]);
    expect(c.headline).toBe("Outra");
  });
});

describe("créditos em entregas", () => {
  const tools = [
    { id: "criativos", credit_cost: 1, enabled: true, coming_soon: false },
    { id: "copies", credit_cost: 1, enabled: true, coming_soon: false },
    { id: "paginas", credit_cost: 1, enabled: true, coming_soon: false },
    { id: "videos", credit_cost: 8, enabled: true, coming_soon: false },
  ];
  it("traduz o saldo do plano pelo custo real de cada ferramenta", () => {
    expect(creditExamples(30, tools)).toEqual({ image: 30, video: 3 });
    expect(creditExamplesText(30, tools)).toBe("Até 30 criativos, copies ou páginas por mês, ou 3 vídeos");
    expect(creditExamplesText(8, tools)).toBe("Até 8 criativos, copies ou páginas por mês, ou 1 vídeo");
  });
  it("sem vídeo ativo ou sem crédito, não inventa", () => {
    expect(creditExamplesText(30, tools.map((t) => (t.id === "videos" ? { ...t, coming_soon: true } : t)))).toBe("Até 30 criativos, copies ou páginas por mês");
    expect(creditExamplesText(0, tools)).toBeNull();
    expect(creditExamplesText(30, [])).toBeNull();
  });
  it("copy e página só entram na frase se custam o mesmo que o criativo", () => {
    const pricey = tools.map((t) => (t.id === "paginas" ? { ...t, credit_cost: 3 } : t));
    expect(creditExamplesText(30, pricey)).toBe("Até 30 criativos ou copies por mês, ou 3 vídeos");
    expect(creditNote(tools)).toBe("Crédito é uso de IA: cada criativo, copy ou página gasta 1; cada vídeo, 8.");
    expect(creditNote([])).toBeNull();
  });
});
