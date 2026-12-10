import { describe, expect, it } from "vitest";
import { amberScene, STONE_ASPECT } from "./layout";
import { AMBER_DEFAULTS } from "./params";

describe("amber placement", () => {
  it("desktop: just right of the logo at its mid-height, at least 20% of the hero's height tall, clear of the navbar", () => {
    const logo = { left: 48, top: 230, width: 500, height: 102 };
    const s = amberScene(1425, 540, false, AMBER_DEFAULTS, logo, { left: 465, top: 0, width: 960, height: 540 });
    expect(s.W * STONE_ASPECT).toBeGreaterThanOrEqual(0.2 * 540);
    expect(s.x - s.W / 2).toBeGreaterThan(logo.left + logo.width + 20);
    expect(s.x).toBeLessThan(1425 * 0.56 + 1);
    expect(Math.abs(s.y - (logo.top + logo.height / 2))).toBeLessThan(2);
    expect(s.y - (s.W * STONE_ASPECT) / 2).toBeGreaterThan(64 + 20);
    expect(s.R).toBeCloseTo(s.W * AMBER_DEFAULTS.reach);
  });
  it("phone: at least 45px tall, in the picture's bottom-left, above the logo", () => {
    const logo = { left: 65, top: 187, width: 260, height: 52 };
    const s = amberScene(390, 416, true, AMBER_DEFAULTS, logo, { left: 0, top: 0, width: 390, height: 219 });
    expect(s.W * STONE_ASPECT).toBeGreaterThanOrEqual(45);
    expect(s.x - s.W / 2).toBeGreaterThanOrEqual(10);
    expect(s.y + (s.W * STONE_ASPECT) / 2).toBeLessThan(logo.top);
    expect(s.y - (s.W * STONE_ASPECT) / 2).toBeGreaterThan(0);
  });
  it("without a logo it still lands inside the hero", () => {
    const s = amberScene(1425, 540, false, AMBER_DEFAULTS, null, null);
    expect(s.x).toBeGreaterThan(0);
    expect(s.y + s.W * 0.5).toBeLessThan(540);
  });
});
