import { describe, expect, it } from "vitest";
import { axes, body, float, shove } from "./orbit";

const until = (bodies: Parameters<typeof float>[0], upright: boolean) => {
  let s = 0;
  while (float(bodies, 1 / 60, upright) && s < 40) s += 1 / 60;
  return s;
};

describe("weightlessness", () => {
  it("floats on after a push, then finds its place exactly and comes to rest", () => {
    const b = body(100, 0, 1, [0.4, -0.5, 0.2]);
    shove(b, 60, -30, 0.4, 1.2, 0.3);
    for (let i = 0; i < 60; i++) float([b], 1 / 60, false);
    const early = b.ox;
    for (let i = 0; i < 18; i++) float([b], 1 / 60, false);
    expect(b.ox).toBeGreaterThan(early);
    const s = until([b], false);
    expect(s).toBeGreaterThan(3);
    expect(s).toBeLessThan(12);
    expect([b.ox, b.oy, ...b.turn]).toEqual([0, 0, 0.4, -0.5, 0.2]);
  });

  it("never drifts out of sight nor turns a letter past reading, however wildly it is scribbled over", () => {
    const b = body(0, 0, 1);
    for (let i = 0; i < 240; i++) {
      if (i % 3 === 0) shove(b, i % 2 ? 130 : -110, 90, 2, 2.4, -2);
      float([b], 1 / 60, true);
      expect(Math.abs(b.ox)).toBeLessThanOrEqual(27);
      expect(b.oy).toBeLessThanOrEqual(7);
      expect(b.oy).toBeGreaterThanOrEqual(-50);
      expect(Math.abs(b.turn[1])).toBeLessThan(1.3);
    }
  });

  it("keeps its axes at right angles", () => {
    const [x, y] = axes(0.7, -1.1, 2.3);
    expect(Math.hypot(...x)).toBeCloseTo(1);
    expect(Math.hypot(...y)).toBeCloseTo(1);
    expect(x[0] * y[0] + x[1] * y[1] + x[2] * y[2]).toBeCloseTo(0);
  });
});
