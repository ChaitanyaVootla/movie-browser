import { describe, expect, it } from "vitest";
import { addPluck, addSag, createModes, displacement, modesLevel, stepModes } from "./modes";

describe("web modes", () => {
  it("a pluck's series reproduces the V: its peak at s0, zero at the ends", () => {
    const m = createModes(40);
    addPluck(m.a, 0.3, 20);
    expect(displacement(m, 0.3)).toBeGreaterThan(18);
    expect(displacement(m, 0.3)).toBeLessThan(21);
    expect(Math.abs(displacement(m, 0))).toBeLessThan(1e-9);
    expect(Math.abs(displacement(m, 1))).toBeLessThan(1e-9);
    expect(displacement(m, 0.65)).toBeCloseTo(10, 0);
  });

  it("a sag's series is the parabola 4 sag s(1-s)", () => {
    const m = createModes(15);
    addSag(m.a, 12);
    expect(displacement(m, 0.5)).toBeCloseTo(12, 0);
    expect(displacement(m, 0.25)).toBeCloseTo(9, 0);
  });

  it("a released pluck swings through and decays under a second", () => {
    const m = createModes();
    addPluck(m.a, 0.5, 30);
    let crossed = false;
    const f1 = 3.2;
    for (let t = 0; t < 0.35; t += 1 / 60) {
      stepModes(m, 1 / 60, f1, 3.8);
      if (displacement(m, 0.5) < -2) crossed = true;
    }
    expect(crossed).toBe(true);
    for (let t = 0.35; t < 0.95; t += 1 / 60) stepModes(m, 1 / 60, f1, 3.8);
    expect(modesLevel(m, f1)).toBeLessThan(30 * 0.1);
  });

  it("is stable at a 30 fps step and with high modes", () => {
    const m = createModes();
    addPluck(m.a, 0.1, 8);
    for (let i = 0; i < 200; i++) stepModes(m, 1 / 30, 6, 3.8);
    expect(Number.isFinite(displacement(m, 0.4))).toBe(true);
    expect(modesLevel(m, 6)).toBeLessThan(0.01);
  });
});
