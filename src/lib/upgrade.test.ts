import { describe, expect, it } from "vitest";
import { downsellPack, proPlan, upgradeLabel } from "./upgrade";
import type { CreditPack, Plan } from "./types";

const pack = (p: Partial<CreditPack>): CreditPack => ({ id: "x", name: "", credits: 20, price_cents: 2700, highlight: false, checkout_url: "https://pay", active: true, sort: 0, ...p });

describe("upgrade e downsell", () => {
  it("rótulo do upgrade: 1º mês só para quem está no Radar", () => {
    expect(upgradeLabel(true)).toBe("Liberar no Pro — 1º mês R$ 97");
    expect(upgradeLabel(false)).toBe("Assinar o Pro — R$ 197/mês");
  });
  it("downsell é o pacote de 20 créditos com link", () => {
    expect(downsellPack([pack({ id: "a", price_cents: 2900 }), pack({ id: "b" })])?.id).toBe("b");
    expect(downsellPack([pack({ checkout_url: null })])).toBeUndefined();
    expect(downsellPack([pack({ credits: 100 })])).toBeUndefined();
  });
  it("Pro só se estiver ativo", () => {
    expect(proPlan([{ id: "pro", active: false } as Plan])).toBeUndefined();
    expect(proPlan([{ id: "pro", active: true } as Plan])?.id).toBe("pro");
  });
});
