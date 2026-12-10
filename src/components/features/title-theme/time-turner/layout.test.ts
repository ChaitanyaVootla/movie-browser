import { describe, expect, it } from "vitest";
import { placeTurner } from "./layout";

describe("placeTurner", () => {
  const logo = { left: 48, top: 180, width: 410, height: 176 };

  it("desktop: 22% of the hero across, just right of the logo, level with it", () => {
    const s = placeTurner({ width: 1440, height: 540, logo, pictureHeight: 540, phone: false });
    expect(s.diameter).toBe(119);
    expect(s.homeX - s.diameter / 2 - (logo.left + logo.width)).toBeGreaterThanOrEqual(24);
    expect(s.homeX - s.diameter / 2 - (logo.left + logo.width)).toBeLessThan(40);
    expect(s.homeY).toBeGreaterThan(logo.top);
    expect(s.homeY).toBeLessThan(logo.top + logo.height);
    expect(s.homeY - s.diameter / 2).toBeGreaterThan(64);
    expect(s.pivotY).toBeLessThan(0);
  });

  it("desktop: moves right of a wide logo", () => {
    const wide = { ...logo, width: 600 };
    const s = placeTurner({ width: 1440, height: 540, logo: wide, pictureHeight: 540, phone: false });
    expect(s.homeX - s.diameter / 2).toBeGreaterThan(wide.left + wide.width + 20);
  });

  it("phone: at least 72 px, right of the centred logo, on screen", () => {
    const plogo = { left: 105, top: 187, width: 180, height: 80 };
    const s = placeTurner({ width: 390, height: 440, logo: plogo, pictureHeight: 250, phone: true });
    expect(s.diameter).toBeGreaterThanOrEqual(72);
    expect(s.homeX - s.diameter / 2).toBeGreaterThan(plogo.left + plogo.width);
    expect(s.homeX + s.diameter / 2).toBeLessThan(390);
    expect(s.homeY).toBeCloseTo(plogo.top + plogo.height / 2, 5);
  });

  it("phone: with no room beside a wide logo, top right of the picture above the title", () => {
    const plogo = { left: 40, top: 187, width: 310, height: 80 };
    const s = placeTurner({ width: 390, height: 440, logo: plogo, pictureHeight: 250, phone: true });
    expect(s.homeX).toBeGreaterThan(390 * 0.6);
    expect(s.homeX + s.diameter / 2).toBeLessThan(390);
    expect(s.homeY + s.diameter * 0.6).toBeLessThan(plogo.top);
  });
});
