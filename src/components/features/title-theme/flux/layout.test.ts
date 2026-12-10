import { describe, expect, it } from "vitest";
import { containedRect, fluxScene, PAD } from "./layout";
import { FLUX_DEFAULTS } from "./params";

const P = FLUX_DEFAULTS;
// The Back to the Future hero at 1440x900: logo drawn at ~(48,150) 392x182, hero ~540 tall.
const LOGO = { left: 48, top: 150, width: 392, height: 182 };

const overlaps = (a: { left: number; top: number; width: number; height: number }, b: typeof a) =>
  a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;

describe("fluxScene (desktop)", () => {
  it("is about 20% of the hero tall and at least 60px", () => {
    const s = fluxScene(1440, 560, false, P, LOGO, null, 540);
    expect(s.S).toBeGreaterThanOrEqual(100);
    expect(s.S).toBeLessThanOrEqual(115);
    expect(s.W).toBeLessThan(s.S);
  });

  it("sits beside the logo when the gap above it is too small, never on it", () => {
    const s = fluxScene(1440, 560, false, P, LOGO, null, 540);
    expect(s.placement).toBe("beside");
    const box = { left: s.boxLeft, top: s.boxTop, width: s.W, height: s.S };
    expect(overlaps(box, LOGO)).toBe(false);
    expect(s.boxTop).toBeGreaterThanOrEqual(64); // under the navbar
    expect(s.boxTop).toBeLessThan(LOGO.top); // up by the logo's top edge
    expect(s.boxLeft + s.W).toBeLessThan(1440 * 0.45); // in the seam, left of the car
  });

  it("goes above the logo when the whole box fits there", () => {
    const logo = { ...LOGO, top: 260 };
    const s = fluxScene(1440, 640, false, P, logo, null, 620);
    expect(s.placement).toBe("above");
    expect(s.boxTop + s.S).toBeLessThanOrEqual(logo.top);
    expect(s.boxTop).toBeGreaterThanOrEqual(64);
  });

  it("falls back to a smaller box above a wide logo on a narrow desktop", () => {
    const logo = { left: 40, top: 150, width: 520, height: 200 };
    const s = fluxScene(900, 560, false, P, logo, null, 540);
    expect(s.placement).toBe("above");
    expect(s.S).toBeGreaterThanOrEqual(60);
  });

  it("without a logo uses the direction's spot", () => {
    const s = fluxScene(1440, 560, false, P, null, null, 540);
    expect(s.boxLeft + s.W / 2).toBeCloseTo(1440 * 0.14, 0);
  });

  it("pads the canvas for the hoses and the bloom", () => {
    const s = fluxScene(1440, 560, false, P, LOGO, null, 540);
    expect(s.canvas.left).toBe(s.boxLeft - Math.round(s.S * PAD));
    expect(s.canvas.width).toBe(s.W + 2 * Math.round(s.S * PAD));
  });

  it("scales with size", () => {
    const a = fluxScene(1440, 560, false, P, LOGO, null, 540);
    const b = fluxScene(1440, 560, false, { ...P, size: 0.7 }, LOGO, null, 540);
    expect(b.S).toBeLessThan(a.S);
  });
});

describe("fluxScene (phone)", () => {
  it("sits large in the picture's top-left sky, above the car's nose and clear of the logo", () => {
    const s = fluxScene(390, 900, true, P, { left: 110, top: 185, width: 170, height: 80 }, { left: 0, top: 0, width: 390, height: 219 });
    expect(s.placement).toBe("corner");
    // Owner: it read as a tiny icon at ~58px; now ~42% of the picture's height.
    expect(s.S).toBeGreaterThanOrEqual(85);
    expect(s.boxLeft).toBeLessThan(30);
    // The car's headlight glow starts ~47% down the picture (~103px).
    expect(s.boxTop + s.S).toBeLessThanOrEqual(104);
    expect(s.boxTop + s.S).toBeLessThan(185);
  });
});

describe("containedRect", () => {
  it("letterboxes a wide image inside a taller box", () => {
    const r = containedRect({ left: 0, top: 0, width: 400, height: 400 }, { w: 800, h: 400 }, { x: 0, y: 0.5 });
    expect(r).toEqual({ left: 0, top: 100, width: 400, height: 200 });
  });
});
