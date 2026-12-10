import { describe, expect, it } from "vitest";
import { briefcaseScene, CASE, CASE_HEIGHT } from "./layout";
import { BRIEFCASE_DEFAULTS } from "./params";

describe("briefcase placement", () => {
  it("desktop: below and right of the logo, never on it, at least 11% of the hero's height tall, inside the hero", () => {
    const logo = { left: 48, top: 217, width: 499, height: 114 };
    const s = briefcaseScene(1425, 540, false, BRIEFCASE_DEFAULTS, logo, { left: 465, top: 0, width: 960, height: 540 });
    expect(CASE_HEIGHT * s.W).toBeGreaterThanOrEqual(0.11 * 540);
    expect(s.x - s.W / 2).toBeGreaterThan(logo.left + logo.width + 20);
    // Even with the lid up it stays under the logo's bottom line.
    expect(s.y - (CASE_HEIGHT + CASE.lift) * s.W).toBeGreaterThanOrEqual(logo.top + logo.height);
    expect(s.y).toBeLessThanOrEqual(540 - 50);
    expect(s.gapY).toBeCloseTo(s.y - CASE.base * s.W);
    expect(s.hit.left).toBeLessThan(s.x - s.W / 2);
    expect(s.hit.top).toBeLessThan(s.y - CASE_HEIGHT * s.W);
  });
  it("phone: at least 45px tall, in the picture's bottom-left, above the logo, the raised lid on screen", () => {
    const logo = { left: 65, top: 187, width: 260, height: 59 };
    const s = briefcaseScene(390, 424, true, BRIEFCASE_DEFAULTS, logo, { left: 0, top: 0, width: 390, height: 219 });
    expect(CASE_HEIGHT * s.W).toBeGreaterThanOrEqual(45);
    expect(s.x - s.W / 2).toBeGreaterThanOrEqual(10);
    expect(s.y).toBeLessThan(logo.top);
    expect(s.y - (CASE_HEIGHT + CASE.lift) * s.W).toBeGreaterThan(0);
  });
});
