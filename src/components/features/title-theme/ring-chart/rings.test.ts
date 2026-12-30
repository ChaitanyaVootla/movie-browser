import { describe, expect, it } from "vitest";
import { routePiece } from "./ink";
import { chainOf, CROSS, EDGES, gapOf, MEETS, nearestTo, NOTCH, onChart, rests, ringAt, turn, type Pose, type Ring } from "./rings";

const ring = (a: number, more: Partial<Ring> = {}): Ring => ({ a, w: 0, want: null, goal: null, ...more });
const run = (r: Ring, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 120) turn(r, 1 / 120);
  return r;
};

describe("a ring", () => {
  it("runs on when let go and comes to rest in a notch", () => {
    const r = run(ring(0.2, { w: 6 }), 6);
    expect(rests(r)).toBe(true);
    expect(r.a).toBeGreaterThan(1.5);
    expect(r.a / NOTCH).toBeCloseTo(Math.round(r.a / NOTCH), 6);
  });
  it("follows the hand and stops where it was told to", () => {
    expect(run(ring(0, { want: 0.7 }), 1).a).toBeCloseTo(0.7, 2);
    expect(run(ring(0, { goal: 7 * NOTCH }), 4)).toEqual(ring(7 * NOTCH));
  });
});

describe("the route", () => {
  it("goes on from ring to ring when they fit, and only then", () => {
    for (let i = 0; i < 3; i++) {
      const [inner, outer] = [routePiece(i, 0).at(-1), [0, 1, 2, 3].map((k) => routePiece(i + 1, k)[0])];
      expect(Math.min(...outer.map((p) => Math.hypot(p.x - (inner?.x ?? 9), p.y - (inner?.y ?? 9))))).toBeLessThan(1e-9);
    }
    expect(CROSS).toHaveLength(EDGES.length - 1);
    expect(gapOf(0.3, 0.3 + 3 * MEETS)).toBeCloseTo(0, 9);
    expect(chainOf([ring(0), ring(MEETS), ring(NOTCH), ring(NOTCH)], 0)).toEqual([0, 1]);
    expect(chainOf([ring(0), ring(MEETS), ring(0), ring(0, { w: 1 })], 1)).toEqual([0, 1, 2]);
  });
});

describe("the point of the chart under the hand", () => {
  const pose: Pose = { x: 300, y: 200, r: 100, eye: 340, lean: -0.42 };
  it("is found on the leaning chart, also when it is upside down", () => {
    const up = onChart(pose, 300, 260);
    const down = onChart({ ...pose, lean: -0.42 - Math.PI }, 300, 260);
    expect(onChart(pose, 300, 200)).toEqual({ x: 0, y: 0 });
    expect(up.y).toBeGreaterThan(0.5);
    expect(down.y).toBeCloseTo(-up.y, 6);
    expect(nearestTo(up.x, 1)).toBeCloseTo(0);
  });
  it("tells the ring", () => {
    expect([0.05, 0.3, 0.5, 0.7, 0.9, 1.6].map((x) => ringAt({ x, y: 0 }))).toEqual([0, 0, 1, 2, 3, 3]);
  });
});
