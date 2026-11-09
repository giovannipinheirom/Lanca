import { describe, expect, it } from "vitest";
import { LANDING_DEFAULTS, landingPlans, withDefaults } from "./landing";

const plans = [
  { id: "free", name: "Grátis", price_cents: 0, active: true },
  { id: "basico", name: "Básico", price_cents: 5900, active: true },
  { id: "profissional", name: "Profissional", price_cents: 11900, active: true },
  { id: "premium", name: "Premium", price_cents: 17900, active: true },
  { id: "pro", name: "Pro", price_cents: 19700, active: true },
];

describe("landingPlans", () => {
  it("mostra só Essencial e Pro por padrão", () => {
    const out = landingPlans(plans, LANDING_DEFAULTS);
    expect(out.map((p) => [p.id, p.name])).toEqual([["basico", "Essencial"], ["pro", "Pro"]]);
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
    expect(c.plan_ids).toEqual(["basico", "pro"]);
    expect(c.headline).toBe("Outra");
  });
});
