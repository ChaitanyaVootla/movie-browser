import { describe, expect, it } from "vitest";
import { fits, inkProfile, placePortal, slingScene } from "./layout";
import { SLING_RING_DEFAULTS } from "./params";

// Desktop 1425x540, the logo as measured on the dev page: a narrow top line ("DOCTOR") over a wide one.
const logo = { left: 48, top: 197, width: 499, height: 134 };
function twoLineInk() {
  const tops = new Float32Array(499).fill(Infinity);
  for (let i = 0; i < 499; i++) tops[i] = i >= 97 && i <= 392 ? 197 : 250;
  return { left: 48, tops };
}
const desk = (ink = twoLineInk()) =>
  slingScene({ width: 1425, height: 540, phone: false, logo, ink, face: { x: 930, y: 50, r: 86 }, figure: null, pictureWidth: 1425, params: SLING_RING_DEFAULTS });

describe("slingScene (desktop)", () => {
  it("sizes the portal at 26% of the hero's height", () => {
    expect(desk().r).toBeCloseTo(70.2, 1);
  });

  it("opens by itself above the logo's right half, clear of the letters, the navbar and the head", () => {
    const s = desk();
    const h = s.home;
    expect(h).not.toBeNull();
    if (!h) return;
    expect(h.r).toBeCloseTo(s.r, 5);
    expect(h.x).toBeGreaterThan(logo.left + logo.width * 0.5);
    expect(h.x).toBeLessThan(s.width * 0.45);
    expect(h.y - h.r).toBeGreaterThanOrEqual(64);
    // Above the letters in every column it spans.
    for (let x = Math.ceil(h.x - h.r); x <= h.x + h.r; x++) {
      const i = x - 48;
      if (i < 0 || i >= 499) continue;
      const dy = Math.sqrt(h.r * h.r - (x - h.x) ** 2);
      expect(h.y + dy).toBeLessThan(s.ink?.tops[i] ?? Infinity);
    }
    expect(Math.hypot(h.x - 930, h.y - 50)).toBeGreaterThan(h.r + 86);
  });

  it("keeps a clicked portal off the logo and the rows under it", () => {
    const s = desk();
    const c = placePortal(s, { x: 200, y: 280 }, s.r);
    expect(c).not.toBeNull();
    if (c) expect(fits(s, c)).toBe(true);
    expect(fits(s, { x: 200, y: 280, r: s.r })).toBe(false);
  });

  it("shrinks a clicked portal to open near the click rather than far away", () => {
    const s = desk();
    const c = placePortal(s, { x: 260, y: 130 }, s.r, 0.5);
    expect(c).not.toBeNull();
    if (!c) return;
    expect(c.r).toBeLessThan(s.r);
    expect(c.r).toBeGreaterThanOrEqual(s.rMin - 0.01);
    expect(Math.hypot(c.x - 260, c.y - 130)).toBeLessThan(c.r);
  });

  it("falls back to the logo's box when its pixels cannot be read", () => {
    const s = slingScene({ width: 1425, height: 540, phone: false, logo, ink: null, face: null, figure: null, pictureWidth: 1425, params: SLING_RING_DEFAULTS });
    expect(s.home).not.toBeNull();
    expect(fits(s, { x: 300, y: 260, r: 60 })).toBe(false);
  });

  it("keeps the canvas under the navbar", () => {
    expect(desk().canvas.top).toBe(64);
  });
});

describe("slingScene (phone)", () => {
  it("sizes by the picture's width, sits above the logo and clear of the head and the figure", () => {
    const s = slingScene({
      width: 390,
      height: 434,
      phone: true,
      logo: { left: 65, top: 187, width: 260, height: 70 },
      ink: null,
      face: { x: 190, y: 22, r: 36 },
      figure: { left: 152, top: 20, width: 82, height: 200 },
      pictureWidth: 390,
      params: SLING_RING_DEFAULTS,
    });
    expect(s.r).toBeCloseTo(58.5, 1);
    const h = s.home;
    expect(h).not.toBeNull();
    if (!h) return;
    expect(h.y + h.r).toBeLessThan(187);
    expect(h.x + h.r).toBeLessThan(152);
    expect(s.tapR).toBeLessThan(s.r);
  });
});

describe("inkProfile", () => {
  it("maps image letter tops to CSS columns of the ink box, highest ink wins", () => {
    const tops = new Float32Array([Infinity, 10, 4, Infinity]);
    const p = inkProfile(tops, 4, 20, { left: 100, top: 50, width: 2, height: 40 });
    expect(p.left).toBe(100);
    expect(p.tops[0]).toBeCloseTo(70);
    expect(p.tops[1]).toBeCloseTo(58);
  });
});
