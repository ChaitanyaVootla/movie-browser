import { describe, expect, it } from "vitest";
import { behind, createLight, flare, passAt, stepLight, type Pass } from "./light";

describe("the light behind the amber", () => {
  it("eases to where it is sent, without overshooting, and then reports rest", () => {
    const l = createLight(0, 0);
    l.tx = 100;
    l.ti = 1;
    let last = 0;
    let moving = true;
    for (let i = 0; i < 600 && moving; i++) {
      moving = stepLight(l, 1 / 60);
      expect(l.x).toBeGreaterThanOrEqual(last);
      expect(l.x).toBeLessThanOrEqual(100);
      last = l.x;
    }
    expect(moving).toBe(false);
    expect(l.x).toBe(100);
    expect(l.i).toBe(1);
  });
  it("comes up faster than it dies", () => {
    const up = createLight(0, 0);
    up.ti = 1;
    const down = createLight(0, 0);
    down.i = 1;
    for (let i = 0; i < 12; i++) {
      stepLight(up, 1 / 60);
      stepLight(down, 1 / 60);
    }
    expect(up.i).toBeGreaterThan(1 - down.i);
  });
  it("is fully behind the stone at its centre and not at all from far away", () => {
    expect(behind({ x: 0, y: 0 }, 0, 0, 100)).toBe(1);
    expect(behind({ x: 60, y: 0 }, 0, 0, 100)).toBeGreaterThan(0.3);
    expect(behind({ x: 200, y: 0 }, 0, 0, 100)).toBe(0);
  });
  it("a pass crosses behind the stone, dark at both ends, slowest in the middle", () => {
    const p: Pass = { t0: 0, dur: 4, x0: -1.25, y0: 0.3, x1: 1.25, y1: -0.2, bow: 0 };
    const a = passAt(p, 0, 500, 300, 100);
    const m = passAt(p, 2000, 500, 300, 100);
    const z = passAt(p, 4000, 500, 300, 100);
    expect(a.i).toBe(0);
    expect(z.i).toBe(0);
    expect(z.done).toBe(true);
    expect(m.i).toBe(1);
    expect(m.x).toBeCloseTo(500);
    expect(behind(m, 500, 300, 100)).toBeGreaterThan(0.9);
    const stepMid = passAt(p, 2100, 500, 300, 100).x - passAt(p, 1900, 500, 300, 100).x;
    const stepEdge = passAt(p, 300, 500, 300, 100).x - passAt(p, 100, 500, 300, 100).x;
    expect(stepMid).toBeLessThan(stepEdge);
  });
  it("a flare opens wide, breathes, and is over after the hold", () => {
    expect(flare(0.3, 2.6).k).toBeGreaterThan(1.4);
    expect(flare(0.3, 2.6).done).toBe(false);
    expect(flare(2.6, 2.6)).toEqual({ k: 1, i: 1, done: true });
  });
});
