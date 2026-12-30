import { describe, expect, it } from "vitest";
import { addRipple, FIT, LANDS, noRipples, RIPPLE_LIFE, strike, SWELL, swellRate, WHOLE } from "./motion";
import { parseProtegoParams, PROTEGO_DEFAULTS } from "./params";
import { domeOver, onDome, TILT } from "./space";

describe("protego dome", () => {
  const ink = { left: 48, top: 144, width: 405, height: 180 };
  it("covers the letters and keeps off the picture's edge and the line below", () => {
    const d = domeOver(ink, 1, false, 1440);
    expect(d.x - d.r).toBeLessThan(ink.left);
    expect(d.x - d.r).toBeGreaterThanOrEqual(5);
    expect(d.x + d.r).toBeGreaterThan(ink.left + ink.width);
    expect(d.y - d.r * d.tall * Math.cos(TILT)).toBeLessThan(ink.top - 40);
    // The near edge of its foot.
    expect(d.y + d.r * Math.sin(TILT)).toBeCloseTo(ink.top + ink.height + 20);
  });
  it("finds the near side under a point, on the unit half-sphere", () => {
    const p = onDome(0.3, 0.4, 0.95);
    expect(p).not.toBeNull();
    if (!p) return;
    expect(Math.hypot(...p)).toBeCloseTo(1);
    expect(p[1]).toBeGreaterThan(0);
    expect(p[2]).toBeGreaterThan(0);
    expect(onDome(1.2, 0.2, 0.95)).toBeNull();
    expect(onDome(0, -0.4, 0.95)).toBeNull();
  });
  it("the spell flies, lands, burns a hole, and the threads cross it before the skin closes", () => {
    expect(strike(-1)).toBe(WHOLE);
    expect(strike(LANDS / 2)).toMatchObject({ bolt: 0.5, since: -1, hole: 0 });
    expect(strike(LANDS + 0.05).flare).toBeGreaterThan(0.8);
    expect(strike(LANDS + 1).hole).toBeGreaterThan(0.3);
    const knit = strike(LANDS + 2.4);
    expect(knit.gap).toBeLessThan(knit.hole);
    expect(strike(LANDS + 3.6)).toMatchObject({ hole: 0, gap: 0, heat: 0 });
    expect(strike(FIT)).toBe(WHOLE);
  });
  it("a swell starts and ends still", () => {
    expect(swellRate(0)).toBe(0);
    expect(swellRate(SWELL / 2)).toBeGreaterThan(0.8);
    expect(swellRate(SWELL)).toBe(0);
    expect(swellRate(SWELL + 1)).toBe(0);
  });
  it("a new ripple takes the oldest one's place", () => {
    const r = noRipples();
    addRipple(r, [0, 0, 1], 1);
    r.forEach((one) => (one.age = Math.min(RIPPLE_LIFE, one.age + 0.5)));
    addRipple(r, [1, 0, 0], 0.5);
    expect(r.filter((one) => one.age < RIPPLE_LIFE)).toHaveLength(2);
    expect(r).toHaveLength(3);
  });
  it("params fall back to the defaults", () => {
    expect(parseProtegoParams({ size: "x" })).toEqual(PROTEGO_DEFAULTS);
  });
});
