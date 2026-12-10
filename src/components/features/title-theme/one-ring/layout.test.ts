import { describe, expect, it } from "vitest";
import { placeRing } from "./layout";
import { clearOfLogo } from "./motion";

describe("placeRing", () => {
  it("desktop: beside the wordmark, right of it and level with its middle, a clear gap away", () => {
    // The Fellowship hero at 1440x900: the drawn logo 48..548 x 222..332.
    const logo = { left: 48, top: 222, width: 500, height: 110 };
    const s = placeRing({ width: 1425, height: 540, logo, pictureHeight: 540, phone: false });
    const r = s.diameter / 2;
    expect(s.diameter).toBeGreaterThanOrEqual(80);
    expect(s.homeX - r).toBeGreaterThan(logo.left + logo.width + 20);
    expect(s.homeX).toBeLessThan(1425 * 0.5);
    expect(Math.abs(s.homeY - (logo.top + logo.height / 2))).toBeLessThan(2);
    // A pointer never makes it jump: home is already clear of the logo.
    expect(clearOfLogo(s.homeX, s.homeY, r, s.logo)).toEqual([s.homeX, s.homeY]);
  });

  it("phone: right of the centred logo, level with its middle, as large as the gutter allows", () => {
    const logo = { left: 65, top: 187, width: 260, height: 55 };
    const s = placeRing({ width: 390, height: 419, logo, pictureHeight: 219, phone: true });
    const r = s.diameter / 2;
    expect(s.diameter).toBeGreaterThanOrEqual(46);
    expect(s.homeX - r).toBeGreaterThanOrEqual(logo.left + logo.width + 6);
    expect(s.homeX + r).toBeLessThanOrEqual(390 - 8);
    expect(s.homeY).toBeCloseTo(logo.top + logo.height / 2);
    expect(clearOfLogo(s.homeX, s.homeY, r, s.logo)).toEqual([s.homeX, s.homeY]);
  });

  it("phone: on the logo's top line over its right end when the gutter is too narrow", () => {
    const logo = { left: 20, top: 187, width: 350, height: 55 };
    const s = placeRing({ width: 390, height: 419, logo, pictureHeight: 219, phone: true });
    const r = s.diameter / 2;
    expect(s.diameter).toBeGreaterThanOrEqual(46);
    expect(s.homeX + r).toBeLessThanOrEqual(390 - 8);
    expect(s.homeY + r).toBeLessThanOrEqual(logo.top + r * 0.3);
    expect(s.homeY - r).toBeGreaterThanOrEqual(8);
  });
});
