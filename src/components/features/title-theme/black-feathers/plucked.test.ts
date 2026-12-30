import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { MOST_LOOSE, Plucked } from "./plucked";

describe("plucked", () => {
  it("never holds more than the uniforms do", () => {
    const p = new Plucked(createRng(3), 1);
    for (let i = 0; i < 40; i++) p.pluck(i, 0, i % 2, { x: 0, y: -300 });
    expect(p.list).toHaveLength(MOST_LOOSE);
    expect(p.numbers().at).toHaveLength(MOST_LOOSE * 4);
    expect(p.numbers().how).toHaveLength(MOST_LOOSE * 3);
  });

  it("goes up, rocks down slower than a stone, and is gone after its life", () => {
    const p = new Plucked(createRng(7), 1);
    p.pluck(300, 250, 1, { x: 0, y: -330 });
    let top = 250;
    let t = 0;
    let last = 250;
    while (p.step(1 / 60)) {
      t += 1 / 60;
      top = Math.min(top, p.list[0].y);
      last = p.list[0].y;
      if (t > 10) break;
    }
    expect(top).toBeLessThan(200);
    expect(t).toBeGreaterThan(3);
    expect(t).toBeLessThan(5);
    expect(last - top).toBeGreaterThan(60);
    expect(last - top).toBeLessThan(420);
  });
});
