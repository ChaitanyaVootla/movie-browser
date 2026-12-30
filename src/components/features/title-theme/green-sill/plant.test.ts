import { describe, expect, it } from "vitest";
import { GROWN, LEAVES, Plant, YOUNG } from "./plant";

const frame = { foot: { x: 800, y: 509 }, k: 1.27, height: 540 };
const run = (p: Plant, seconds: number) => {
  let moves = true;
  for (let t = 0; t < seconds; t += 1 / 60) moves = p.step(1 / 60);
  return moves;
};

describe("the plant on the sill", () => {
  it("comes to rest after a breath of air", () => {
    const p = new Plant(frame, 3);
    p.breath(1.2, 2.6);
    expect(p.step(1 / 60)).toBe(true);
    expect(run(p, 14)).toBe(false);
  });

  it("turns with the hand, and its leaves go back towards the light", () => {
    const p = new Plant(frame, 3);
    const before = p.leaves.map((l) => l.light);
    p.stroke({ x: 760, y: 300 }, { x: 900, y: 300 }, 1500);
    p.held = false;
    expect(p.turn).toBeGreaterThan(0.5);
    run(p, 12);
    expect(p.leaves.some((l, i) => Math.abs(l.light - before[i]) > 0.1)).toBe(true);
  });

  it("goes back by itself after the great day, also when it is watered meanwhile", () => {
    const p = new Plant(frame, 3);
    p.wholeDay();
    run(p, 3);
    p.water(700);
    expect(p.leaves.slice(YOUNG + 1).every((l) => l.grow > 0.5)).toBe(true);
    run(p, 20);
    expect(p.busy).toBe(false);
    expect(p.day).toBe(0);
    expect(p.leaves.slice(YOUNG + 1).every((l) => l.grow === 0)).toBe(true);
    expect(p.drops).toHaveLength(0);
  });

  it("opens the rolled leaf, and then a new one", () => {
    const p = new Plant(frame, 3);
    p.open();
    run(p, 3);
    expect(p.leaves[GROWN].roll).toBeLessThan(0.01);
    p.open();
    expect(p.leaves[GROWN].roll).toBe(1);
    expect(p.leaves).toHaveLength(LEAVES);
  });
});
