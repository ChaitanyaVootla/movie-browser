import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { EACH, heap, Pile } from "./pile";

const ground = { width: 740, height: 540, size: 1, there: (x: number) => (x < 600 ? 1 : 0), radius: (y: number) => 4 + y / 180, toLetters: () => 1e3 };
const run = (p: Pile, seconds: number) => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) moving = p.step(1 / 60);
  return moving;
};
const farthest = (p: Pile) => {
  let far = 0;
  for (let i = 0; i < p.heap.n; i++) far = Math.max(far, Math.hypot(p.heap.off[i * EACH], p.heap.off[i * EACH + 1]));
  return far;
};

describe("gold heap", () => {
  it("covers the ground from the back to the front, and nothing beyond its edge", () => {
    const h = heap(ground, createRng(5));
    expect(h.n).toBeGreaterThan(5000);
    expect(h.n).toBeLessThan(24000);
    let back = 0;
    for (let i = 0; i < h.n; i++) {
      expect(h.rest[i * EACH]).toBeLessThan(600);
      if (i && h.rest[i * EACH + 1] < h.rest[(i - 1) * EACH + 1] - 30) back++;
    }
    expect(back).toBe(0);
  });

  it("is dug, never far, and slides back to rest", () => {
    const p = new Pile(heap(ground, createRng(5)), 1, createRng(6));
    for (let i = 0; i < 120; i++) {
      p.push(300 + 120 * Math.sin(i / 5), 260, 82, 560 * Math.cos(i / 5), 0, 190);
      p.step(1 / 60);
    }
    expect(farthest(p)).toBeGreaterThan(40);
    expect(farthest(p)).toBeLessThan(105);
    expect(run(p, 7)).toBe(false);
    expect(farthest(p)).toBe(0);
  });

  it("thrown coins land and are gone", () => {
    const p = new Pile(heap(ground, createRng(5)), 1, createRng(6));
    p.throw(30, 300, 200, 40, 0, -520, 190);
    expect(p.step(1 / 60)).toBe(true);
    expect(run(p, 5)).toBe(false);
    expect(p.loose).toHaveLength(0);
  });
});
