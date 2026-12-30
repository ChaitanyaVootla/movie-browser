import { describe, expect, it } from "vitest";
import { Paint } from "./paint";

const settle = (paint: Paint) => {
  let steps = 0;
  while (paint.step(1 / 60) && steps < 5000) steps++;
  return steps;
};

describe("Paint", () => {
  it("runs come down, stop above the floor and come to rest", () => {
    const paint = new Paint(() => 0.5, () => 99, () => 300);
    paint.splash(100, 100, 80, 5, 900);
    expect(settle(paint)).toBeLessThan(5000);
    const runs = paint.runs.filter((r) => r.r > 0);
    expect(runs).toHaveLength(5);
    for (const r of runs) {
      expect(r.y).toBeGreaterThan(r.from);
      expect(r.y).toBeLessThan(300);
    }
    expect(paint.step(1 / 60)).toBe(false);
  });
  it("is clean after the wipe", () => {
    const paint = new Paint(() => 0.5, () => 99, () => 300);
    paint.splash(100, 100, 80, 5, 90);
    paint.clear();
    expect(paint.count).toBe(0);
    expect(paint.step(1 / 60)).toBe(false);
  });
});
