import { describe, expect, it } from "vitest";
import { seedBranding, upgradeFactoryBranding } from "./seed";

describe("upgradeFactoryBranding", () => {
  const old = { ...seedBranding, primary_color: "#FF4D1A", accent_color: "#ff4d1a", font_display: "Cabinet Grotesk" };

  it("troca a marca de fábrica antiga pela atual", () => {
    const b = upgradeFactoryBranding(old);
    expect(b.primary_color).toBe(seedBranding.primary_color);
    expect(b.accent_color).toBe(seedBranding.accent_color);
    expect(b.font_display).toBe(seedBranding.font_display);
  });

  it("não mexe na marca escolhida pelo admin", () => {
    const mine = { ...old, primary_color: "#12a150", accent_color: "#ff4d1a", font_display: "Sora" };
    const b = upgradeFactoryBranding(mine);
    expect(b.primary_color).toBe("#12a150");
    expect(b.accent_color).toBe(seedBranding.accent_color);
    expect(b.font_display).toBe("Sora");
    expect(b.app_name).toBe(mine.app_name);
  });
});
