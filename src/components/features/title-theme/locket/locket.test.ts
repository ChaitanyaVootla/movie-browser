import { describe, expect, it } from "vitest";
import { BEAT, beat, fear, fit, FIT, SHUT } from "./motion";
import { LOCKET_DEFAULTS, parseLocketParams } from "./params";
import { snake } from "./space";

describe("locket", () => {
  it("knocks twice a beat and is still between", () => {
    expect(beat(-1)).toBe(0);
    expect(beat(0.035)).toBeGreaterThan(0.7);
    expect(beat(0.2)).toBeLessThan(0.15);
    expect(beat(0.265)).toBeGreaterThan(0.9);
    expect(beat(BEAT)).toBeLessThan(0.02);
    expect(beat(BEAT + 0.01)).toBe(0);
  });
  it("strains, bursts open, drags everything back in before it shuts, and hangs still", () => {
    expect(fit(-1)).toBe(SHUT);
    expect(fit(0.3).open).toBeLessThan(0.05);
    expect(fit(0.3).out).toBe(0);
    expect(fit(1.5).open).toBeGreaterThan(0.3);
    expect(fit(1.9).out).toBeGreaterThan(0.8);
    expect(fit(3.0).out).toBeLessThan(0.2);
    expect(fit(3.0).pull).toBe(1);
    expect(fit(3.25).open).toBe(0);
    expect(fit(3.25).out).toBe(0);
    expect(fit(FIT)).toBe(SHUT);
  });
  it("always leans away from the pointer", () => {
    const calm = { side: 1, near: 0 };
    expect(fear(calm, 0.8, 0).side).toBe(1);
    expect(fear(calm, -0.8, 0).side).toBe(-1);
    expect(fear(calm, 5, 0).near).toBe(0);
    expect(fear(calm, 0.2, 0).near).toBe(1);
    expect(fear({ side: -1, near: 1 }, 0.05, 0).side).toBe(-1);
  });
  it("the snake's stones touch without overlapping and stay in the field", () => {
    const s = snake();
    for (let i = 1; i < s.length; i++) {
      const gap = Math.hypot(s[i].x - s[i - 1].x, s[i].y - s[i - 1].y) - s[i].r - s[i - 1].r;
      expect(gap).toBeGreaterThan(-0.03);
      expect(gap).toBeLessThan(0.03);
    }
    for (const p of s) expect(Math.hypot(p.x, p.y) + p.r).toBeLessThan(0.41);
  });
  it("params fall back to the defaults", () => {
    expect(parseLocketParams({ pulse: "x" })).toEqual(LOCKET_DEFAULTS);
  });
});
