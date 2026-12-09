import { describe, expect, it } from "vitest";
import { ASPECT, placeMixtape, rolledHeight } from "./layout";

const desktopLogo = { left: 48, top: 202, width: 500, height: 129 };
const phoneLogo = { left: 65, top: 187, width: 260, height: 67 };

describe("placeMixtape", () => {
  it("desktop: beside the logo's top right, clear of it and of the five on the right, plainly visible", () => {
    const p = placeMixtape(1425, 540, false, desktopLogo, 1, 7);
    expect(p.cx - p.width / 2).toBeGreaterThan(desktopLogo.left + desktopLogo.width);
    expect(p.cx + p.width / 2).toBeLessThanOrEqual(1425 * 0.56 + 0.5);
    expect(p.cy - rolledHeight(p.width, 7) / 2).toBeGreaterThanOrEqual(64);
    // The body is at least ~11% of the hero's height (reads at 1x).
    expect((p.width * ASPECT) / 540).toBeGreaterThan(0.11);
    expect((p.width * ASPECT) / 540).toBeLessThan(0.21);
    expect(p.driftY).toBeGreaterThan(0);
  });
  it("desktop: a narrow window shrinks it to fit beside the logo, or puts it above the logo", () => {
    const p = placeMixtape(1100, 500, false, { left: 40, top: 200, width: 400, height: 110 }, 1, 7);
    expect(p.cx - p.width / 2).toBeGreaterThan(440);
    expect(p.cx + p.width / 2).toBeLessThanOrEqual(1100 * 0.56 + 0.5);
    const q = placeMixtape(900, 500, false, { left: 40, top: 200, width: 400, height: 110 }, 1, 7);
    expect(q.cy + rolledHeight(q.width, 7) / 2).toBeLessThanOrEqual(200);
    expect(q.driftY).toBe(0);
  });
  it("phone: beside the logo's top left, above the logo, on screen, no scroll lag", () => {
    const p = placeMixtape(390, 431, true, phoneLogo, 1, 7);
    expect(p.cx - p.width / 2).toBeGreaterThanOrEqual(0);
    expect(p.cx).toBeLessThan(390 / 2);
    expect(p.cy + rolledHeight(p.width, 7, 5) / 2).toBeLessThanOrEqual(phoneLogo.top);
    expect((p.width * ASPECT) / 431).toBeGreaterThan(0.11);
    expect(p.driftY).toBe(0);
  });
  it("falls back without a logo", () => {
    const d = placeMixtape(1425, 540, false, null, 1, 7);
    const m = placeMixtape(390, 431, true, null, 1, 7);
    for (const p of [d, m]) {
      expect(Number.isFinite(p.cx) && Number.isFinite(p.cy) && p.width > 0).toBe(true);
    }
  });
});
