import { describe, expect, it } from "vitest";
import { arcLengths, createRng, densify, drawDuration, noise1, partialStroke, penTiming, wobble, type Pt } from "./pen";

const line = (n: number, step = 4): Pt[] => Array.from({ length: n }, (_, i) => [i * step, 0] as const);

describe("pen", () => {
  it("is deterministic per seed", () => {
    const a = createRng(7);
    const b = createRng(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
    expect(noise1(3, 1, 12.5, 10)).toBe(noise1(3, 1, 12.5, 10));
  });

  it("keeps noise in [-1, 1] and smooth", () => {
    let prev = noise1(9, 2, 0, 10);
    for (let s = 0.5; s < 200; s += 0.5) {
      const v = noise1(9, 2, s, 10);
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
      expect(Math.abs(v - prev)).toBeLessThan(0.3);
      prev = v;
    }
  });

  it("densifies through every control point", () => {
    const ctrl: Pt[] = [[0, 0], [30, 10], [60, 0]];
    const d = densify(ctrl, 3);
    expect(d[0]).toEqual([0, 0]);
    expect(d[d.length - 1]).toEqual([60, 0]);
    expect(d.length).toBeGreaterThan(20);
    expect(d.some(([x, y]) => Math.abs(x - 30) < 1e-9 && Math.abs(y - 10) < 1e-9)).toBe(true);
  });

  it("wobbles a straight line off straight, a little", () => {
    const pts = line(40);
    const w = wobble(pts, 5, 1.3, 0.5);
    const off = w.map(([, y]) => Math.abs(y));
    expect(Math.max(...off)).toBeGreaterThan(0.2);
    expect(Math.max(...off)).toBeLessThan(2.5);
    expect(wobble(pts, 5, 1.3, 0.5)).toEqual(w);
  });

  it("times a doodle to the requested total, slower round corners than on straights", () => {
    const straight = line(30, 3);
    const corner: Pt[] = [...line(15, 3), ...Array.from({ length: 15 }, (_, i) => [42, (i + 1) * 3] as const)];
    const t = penTiming([corner], 1000, createRng(1));
    expect(t.total).toBe(1000);
    expect(t.times[0][t.times[0].length - 1]).toBeCloseTo(1000, 6);
    const dt = t.times[0].slice(1).map((v, i) => v - t.times[0][i]);
    // The segment through the corner takes longer than one late on the straight.
    expect(dt[14]).toBeGreaterThan(dt[25]);
    // Times never go backwards.
    expect(dt.every((d) => d >= 0)).toBe(true);
    // A second stroke starts after a lift.
    const two = penTiming([straight, straight], 1000, createRng(2));
    expect(two.times[1][0]).toBeGreaterThan(two.times[0][two.times[0].length - 1]);
  });

  it("draws for 0.6 to 1.2 s", () => {
    expect(drawDuration(0)).toBe(600);
    expect(drawDuration(100000)).toBe(1200);
  });

  it("returns the drawn part of a stroke", () => {
    const pts = line(5, 10);
    const times = [0, 10, 20, 30, 40];
    expect(partialStroke(pts, times, 0)).toBeNull();
    expect(partialStroke(pts, times, 50)).toEqual(pts);
    const half = partialStroke(pts, times, 25);
    expect(half?.[half.length - 1]).toEqual([25, 0]);
    expect(arcLengths(half ?? [])).toHaveLength(4);
  });
});
