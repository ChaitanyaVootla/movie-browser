import { describe, expect, it } from "vitest";
import { CLOSE_S, LIFT_S, lidAt, lidDuration, nearness, stepJolt, swellAt } from "./lid";

describe("the briefcase lid", () => {
  it("is shut before the click and after the move", () => {
    expect(lidAt(-1, 1.7)).toEqual({ open: 0, glow: 0, phase: "shut" });
    expect(lidAt(lidDuration(1.7), 1.7)).toEqual({ open: 0, glow: 0, phase: "shut" });
    expect(lidDuration(1.7)).toBeCloseTo(LIFT_S + 1.7 + CLOSE_S);
  });
  it("lifts, holds a hand's width up, and comes down, in that order", () => {
    expect(lidAt(0.3, 1.7).phase).toBe("lifting");
    expect(lidAt(LIFT_S + 0.5, 1.7)).toMatchObject({ open: 1, phase: "open" });
    expect(lidAt(LIFT_S + 1.7 + 0.3, 1.7).phase).toBe("closing");
  });
  it("moves smoothly: no jump between frames anywhere in the move", () => {
    let last = 0;
    let worst = 0;
    for (let t = 0; t <= lidDuration(1.7); t += 1 / 60) {
      const o = lidAt(t, 1.7).open;
      worst = Math.max(worst, Math.abs(o - last));
      last = o;
    }
    expect(worst).toBeLessThan(0.09);
    // It starts and ends on the seam.
    expect(lidAt(1 / 60, 1.7).open).toBeLessThan(0.06);
    expect(lidAt(lidDuration(1.7) - 1 / 60, 1.7).open).toBeLessThan(0.09);
  });
  it("the light is out with the first crack and gone when it shuts", () => {
    expect(lidAt(0.25, 1.7).glow).toBeGreaterThan(0.5);
    expect(lidAt(LIFT_S + 0.8, 1.7).glow).toBeGreaterThan(0.9);
    for (let t = 0; t <= lidDuration(1.7); t += 0.05) {
      const g = lidAt(t, 1.7).glow;
      expect(g).toBeGreaterThanOrEqual(0);
      expect(g).toBeLessThanOrEqual(1);
    }
  });
  it("the seam swells and falls back to nothing", () => {
    expect(swellAt(0, 2.6, 0.8)).toBe(0);
    expect(swellAt(1.3, 2.6, 0.8)).toBeCloseTo(0.8);
    expect(swellAt(2.6, 2.6, 0.8)).toBe(0);
  });
  it("knows how near the pointer is", () => {
    expect(nearness(0, 0, 200)).toBe(1);
    expect(nearness(250, 0, 200)).toBeGreaterThan(0);
    expect(nearness(500, 0, 200)).toBe(0);
  });
  it("the thump is small and dies quickly", () => {
    const j = { y: 0, v: 46 };
    let peak = 0;
    let t = 0;
    while (stepJolt(j, 1 / 60) && t < 3) {
      peak = Math.max(peak, Math.abs(j.y));
      t += 1 / 60;
    }
    expect(peak).toBeGreaterThan(0.5);
    expect(peak).toBeLessThan(3);
    expect(t).toBeLessThan(1);
    expect(j).toEqual({ y: 0, v: 0 });
    expect(stepJolt(j, 1 / 60)).toBe(false);
  });
});
