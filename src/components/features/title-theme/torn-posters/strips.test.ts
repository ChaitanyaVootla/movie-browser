import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Falling, Tear } from "./strips";

const run = (t: Tear, seconds: number, seen: number[]) => {
  for (let s = 0; s < seconds; s += 1 / 60) if (t.step(1 / 60, (_ax, _ay, bx) => seen.push(bx))) return true;
  return false;
};

describe("a strip of paper", () => {
  it("tears behind the hand and shows its loose end between fold and hand", () => {
    const t = new Tear(40, 1.6, 0.3);
    const torn: number[] = [];
    // A fast swipe: two events are enough.
    t.pull(100, 200);
    t.pull(500, 200);
    expect(run(t, 0.2, torn)).toBe(false);
    expect(Math.max(...torn)).toBeCloseTo(380, 0);
    const flap = t.flap();
    expect(flap?.x).toBeCloseTo(380, 0);
    expect(flap && flap.x + flap.long).toBeCloseTo(500, 0);
  });
  it("comes off along the whole way once it is let go", () => {
    const t = new Tear(40, 1.6, 0.3);
    const torn: number[] = [];
    t.pull(100, 200);
    t.pull(500, 200);
    t.letGo();
    expect(run(t, 1, torn)).toBe(true);
    expect(Math.max(...torn)).toBeCloseTo(500, 0);
  });
  it("falls out of the hero and is gone", () => {
    const f = new Falling({ x: 300, y: 100, turn: 1.5, long: 90, half: 24, lift: 14, side: 1, seed: 0.4 }, createRng(5));
    let steps = 0;
    while (f.step(1 / 60, 540) && steps < 600) steps++;
    expect(steps).toBeGreaterThan(40);
    expect(steps).toBeLessThan(300);
  });
});
