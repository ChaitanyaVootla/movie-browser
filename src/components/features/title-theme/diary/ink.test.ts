import { describe, expect, it } from "vitest";
import { blotRadius, dripRun, inkLook, makeCorners, makeDrips, makeStainField, penWidth, stainDensity, stepCorners } from "./ink";
import { createRng } from "./script";

describe("inkLook", () => {
  const timing = { writeEnd: 1000, hold: 2000, soak: 1600 };
  it("soaks in: blur grows while it pales, then it is gone", () => {
    const wet = inkLook(500, timing, true);
    const mid = inkLook(3800, timing, false);
    const end = inkLook(4600 + 900, timing, false);
    expect(wet.alpha).toBe(1);
    expect(mid.blur).toBeGreaterThan(wet.blur * 2);
    expect(mid.alpha).toBeLessThan(1);
    expect(mid.alpha).toBeGreaterThan(0);
    expect(end.done).toBe(true);
  });
  it("changes smoothly (no jumps) through hold, soak and drying", () => {
    let prev = inkLook(0, timing, false);
    for (let t = 10; t < 6000; t += 10) {
      const l = inkLook(t, timing, false);
      expect(Math.abs(l.alpha - prev.alpha)).toBeLessThan(0.05);
      expect(Math.abs(l.damp - prev.damp)).toBeLessThan(0.02);
      prev = l;
    }
  });
});

describe("pen", () => {
  it("is thick when slow, thin when fast, and pools when held", () => {
    expect(penWidth(20, 1)).toBeGreaterThan(penWidth(900, 1) * 1.8);
    expect(blotRadius(50, 1)).toBe(0);
    expect(blotRadius(1500, 1)).toBeGreaterThan(blotRadius(300, 1));
  });
});

describe("stain", () => {
  const f = makeStainField(0, 0, 20, 40, 1, createRng(4));
  const at = (x: number, y: number) => Math.floor(y - f.y0) * f.cols + Math.floor(x - f.x0);
  it("wells from the centre and spreads, unevenly", () => {
    const c = at(0, 0);
    expect(stainDensity(f, c, 0.3)).toBeGreaterThan(0);
    const reach: number[] = [];
    for (let a = 0; a < 16; a++) {
      let r = 0;
      for (let d = 0; d < 26; d++) {
        const i = at(Math.cos((a / 16) * 6.28) * d, Math.sin((a / 16) * 6.28) * d);
        if (stainDensity(f, i, 2.5) > 0) r = d;
      }
      reach.push(r);
    }
    expect(Math.max(...reach) - Math.min(...reach)).toBeGreaterThan(3);
    expect(stainDensity(f, at(15, 0), 0.2)).toBe(0);
  });
  it("drips run toward the bottom and slow down", () => {
    for (const d of makeDrips(f, 40, createRng(2))) {
      expect(dripRun(d, d.start)).toBe(0);
      const a = dripRun(d, d.start + 0.2);
      const b = dripRun(d, d.start + 0.4) - a;
      expect(b).toBeLessThan(a + 1e-9);
      expect(d.y0 + dripRun(d, 99)).toBeLessThanOrEqual(40);
    }
  });
});

describe("draught", () => {
  it("lifts the corners and lets them settle back to the page", () => {
    const cs = makeCorners(createRng(1));
    for (let i = 0; i < 30; i++) stepCorners(cs, 1, i / 60, 1 / 60);
    expect(Math.max(...cs.map((c) => c.lift))).toBeGreaterThan(0.2);
    let moving = true;
    for (let i = 0; i < 600 && moving; i++) moving = stepCorners(cs, 0, i / 60, 1 / 60);
    expect(moving).toBe(false);
    expect(Math.max(...cs.map((c) => c.lift))).toBeLessThan(0.01);
  });
});
