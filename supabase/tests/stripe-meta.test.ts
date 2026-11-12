import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { buildMetaEvent, normalizeEmail, normalizePhone } from "../functions/_shared/meta.ts";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

describe("API de Conversões do Meta", () => {
  it("normaliza e-mail e telefone antes do hash", () => {
    expect(normalizeEmail("  Ana@Exemplo.COM ")).toBe("ana@exemplo.com");
    expect(normalizeEmail("sem-arroba")).toBe("");
    expect(normalizePhone("(11) 98765-4321")).toBe("5511987654321");
    expect(normalizePhone("+55 11 98765-4321")).toBe("5511987654321");
    expect(normalizePhone("")).toBe("");
  });

  it("Purchase com valor em reais, BRL, event_id do Pixel e dados com hash", async () => {
    const ev = await buildMetaEvent({ name: "Purchase", eventId: "cs_test_1", time: 1800000000, value: 74, email: "Ana@x.com", phone: "11987654321", fbp: "fb.1.1.2", fbc: "fb.1.1.abc", sourceUrl: "https://lanca-nine.vercel.app/oferta" });
    expect(ev).toEqual({
      event_name: "Purchase", event_time: 1800000000, event_id: "cs_test_1", action_source: "website",
      event_source_url: "https://lanca-nine.vercel.app/oferta",
      user_data: { em: [sha("ana@x.com")], ph: [sha("5511987654321")], fbp: "fb.1.1.2", fbc: "fb.1.1.abc" },
      custom_data: { value: 74, currency: "BRL" },
    });
  });

  it("sem dado do cliente, não manda campo vazio", async () => {
    const ev = await buildMetaEvent({ name: "StartTrial", eventId: "x", time: 1 });
    expect(ev.user_data).toEqual({});
    expect(ev.custom_data).toEqual({});
  });
});
