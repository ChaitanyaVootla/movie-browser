import { describe, expect, it } from "vitest";

import { blade, outside, SLICES, Slicing } from "./slicing";

const make = () => {
  let n = 7;
  const work = new Slicing(() => ((n = (n * 16807) % 2147483647) / 2147483647), () => [3, 0, 0]);
  const run = (seconds: number) => {
    let moves = true;
    for (let t = 0; t < seconds; t += 1 / 60) moves = work.step(1 / 60);
    return moves;
  };
  return { work, run, count: (mode: string) => work.slices.filter((s) => s.mode === mode).length };
};

describe("thin-garlic", () => {
  it("opens with slices on the board and one half off, and rests", () => {
    const { run, count } = make();
    expect(count("lie")).toBe(5);
    expect(count("lean")).toBe(1);
    expect(run(1)).toBe(false);
  });

  it("cuts what the hand asks for, never more slices than there is room for, and rests again", () => {
    const { work, run, count } = make();
    const before = work.cut;
    work.slice(2, 0.3);
    expect(run(3)).toBe(false);
    expect(count("lie")).toBe(7);
    expect(work.cut).toBeLessThan(before);
    for (let i = 0; i < 12; i++) {
      work.slice(4, 0.13);
      run(0.6);
    }
    expect(run(6)).toBe(false);
    expect(count("lie") + count("lean")).toBeLessThanOrEqual(SLICES);
    expect(count("lean")).toBe(1);
    expect(work.away).toBeCloseTo(0);
  });

  it("goes down in tiny strokes, never up on the way, and ends where it began", () => {
    let last = blade(0).lift;
    let stops = 0;
    for (let k = 0.01; k < 0.5; k += 0.01) {
      const { lift } = blade(k);
      expect(lift).toBeLessThanOrEqual(last + 1e-9);
      if (last - lift < 0.002) stops++;
      last = lift;
    }
    expect(stops).toBeGreaterThan(3);
    expect(blade(1).lift).toBeCloseTo(blade(0).lift);
  });

  it("slides under the hand, flies up, and never rests on the letters", () => {
    const { work, run } = make();
    const lying = () => work.slices.filter((s) => s.mode === "lie");
    // Everything that rests lies above the letters: middle plus half its width, in units of the table.
    const low = () => Math.max(...lying().map((s) => s.pos[2] + s.size));
    expect(low()).toBeLessThan(0.6);
    const before = lying().map((s) => s.pos[0]);
    for (let i = 0; i < 20; i++) {
      work.slide([1.3, 0, 0], 0.25, 0.15);
      work.step(1 / 60);
    }
    expect(Math.max(...lying().map((s, i) => Math.abs(s.pos[0] - before[i])))).toBeGreaterThan(0.4);
    work.toss(3);
    expect(run(5)).toBe(false);
    expect(lying()).toHaveLength(5);
    expect(low()).toBeLessThan(0.6);
    for (const s of lying()) expect(outside(s.pos[0], s.pos[2])).toBeLessThan(1.1);
    // Still a fan, not a heap.
    const xs = lying().map((s) => s.pos[0]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.7);
  });

  it("melts everything in the pan and has a fresh clove afterwards", () => {
    const { work, run, count } = make();
    work.slice(1, 0.3);
    run(0.3);
    expect(count("fall")).toBe(1);
    work.panTo = 1;
    work.scrape();
    expect(count("lie") + count("fall")).toBe(0);
    expect(run(1)).toBe(true);
    expect(work.heat).toBeGreaterThan(0);
    work.freshClove();
    run(6);
    work.panTo = 0;
    expect(run(4)).toBe(false);
    expect(count("pan") + count("lie")).toBe(0);
    expect(work.heat).toBeLessThan(0.02);
  });
});
