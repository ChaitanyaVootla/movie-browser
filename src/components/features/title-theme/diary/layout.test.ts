import { describe, expect, it } from "vitest";
import { bookGeometry, inkLimit, NAVBAR, placeBook, rotatedHalf } from "./layout";
import { DIARY_DEFAULTS } from "./params";

const logo = { left: 48, top: 151, width: 445, height: 180 };
// Tall letters at the left and middle (151), short ones over x 110..250 (185).
const ink = { left: 48, step: 2, tops: Array.from({ length: 223 }, (_, i) => (48 + i * 2 > 110 && 48 + i * 2 < 250 ? 185 : 151)) };

describe("placeBook", () => {
  it("rests the book over the short letters, under the navbar, clear of the ink", () => {
    const p = placeBook({ width: 1425, height: 540, phone: false, logo, ink, params: DIARY_DEFAULTS });
    const { hx, hy } = rotatedHalf(p.g, p.angle);
    expect(p.cy - hy).toBeGreaterThanOrEqual(NAVBAR - 10);
    expect(p.cy + hy).toBeLessThan(inkLimit(p.cx - hx, p.cx + hx, logo, ink));
    expect(p.g.H).toBeGreaterThanOrEqual(540 * 0.11);
    expect(p.cx).toBeGreaterThan(1425 * 0.05);
    expect(p.cx).toBeLessThan(1425 * 0.4);
  });

  it("shrinks to fit a crowded top, and never goes under the navbar", () => {
    const high = { ...logo, top: 120 };
    const p = placeBook({ width: 1425, height: 540, phone: false, logo: high, ink: null, params: DIARY_DEFAULTS });
    const { hy } = rotatedHalf(p.g, p.angle);
    expect(p.cy - hy).toBeGreaterThanOrEqual(NAVBAR - 10);
  });

  it("on a phone sits above the logo, at least 45px tall", () => {
    const p = placeBook({ width: 390, height: 444, phone: true, logo: { left: 96, top: 187, width: 198, height: 80 }, ink: null, params: DIARY_DEFAULTS });
    const { hy } = rotatedHalf(p.g, p.angle);
    expect(p.cy + hy).toBeLessThan(187);
    expect(p.g.H).toBeGreaterThanOrEqual(45);
  });

  it("geometry: two pages and the boards fill the cover", () => {
    const g = bookGeometry(140);
    expect(2 * g.pw + 2 * g.ov + 2 * g.stack).toBeCloseTo(140, 5);
    expect(g.ph).toBeGreaterThan(g.pw);
  });
});
