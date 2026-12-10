import { describe, expect, it } from "vitest";
import { LOGO_LIGHT_FALL, LOGO_LIGHT_NEAR, logoLight } from "./art";

describe("logoLight", () => {
  const g = 24;
  it("turns the subtitle fully pale blue, about 35% at WARS's bottom edge, nothing by mid-letter", () => {
    // Measured at 1440x900: subtitle 16-35px from the blade, WARS's bottom ~50px, mid-letter ~84px.
    expect(logoLight(20, g * LOGO_LIGHT_NEAR, g * LOGO_LIGHT_FALL)).toBeGreaterThan(0.95);
    expect(logoLight(35, g * LOGO_LIGHT_NEAR, g * LOGO_LIGHT_FALL)).toBeGreaterThan(0.95);
    // WARS's bottom edge is ~53px from the blade (blade at y 347, letters end at ~294).
    expect(logoLight(53, g * LOGO_LIGHT_NEAR, g * LOGO_LIGHT_FALL)).toBeGreaterThan(0.3);
    expect(logoLight(53, g * LOGO_LIGHT_NEAR, g * LOGO_LIGHT_FALL)).toBeLessThan(0.45);
    expect(logoLight(84, g * LOGO_LIGHT_NEAR, g * LOGO_LIGHT_FALL)).toBeLessThan(0.01);
    expect(logoLight(100, g * LOGO_LIGHT_NEAR, g * LOGO_LIGHT_FALL)).toBe(0);
  });
});
