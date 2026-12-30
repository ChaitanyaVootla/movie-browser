import { describe, expect, it } from "vitest";
import { MOST_TUGS, Tugs } from "./tugs";

describe("tugs", () => {
  it("scribbling on one spot stays one tug of bounded size", () => {
    const t = new Tugs(40);
    for (let i = 0; i < 300; i++) t.pull({ x: 100 + (i % 3) * 6, y: 50 }, { x: 100 + ((i + 1) % 3) * 6, y: 50 }, 20);
    expect(t.list).toHaveLength(1);
    expect(Math.abs(t.list[0].dx)).toBeLessThanOrEqual(20);
  });

  it("keeps to the uniform's size along a long stroke and comes to rest", () => {
    const t = new Tugs(40);
    for (let x = 0; x < 3000; x += 14) t.pull({ x, y: 10 }, { x: x + 14, y: 10 }, 20);
    expect(t.list).toHaveLength(MOST_TUGS);
    expect(t.numbers()).toHaveLength(MOST_TUGS * 4);
    let steps = 0;
    while (t.step(1 / 60) && steps < 1000) steps++;
    expect(steps).toBeLessThan(200);
  });

  it("swings to the other side before it rests", () => {
    const t = new Tugs(40);
    t.pull({ x: 0, y: 0 }, { x: 14, y: 0 }, 20);
    let least = 0;
    while (t.step(1 / 60)) least = Math.min(least, t.numbers()[2]);
    expect(least).toBeLessThan(-6);
  });
});
