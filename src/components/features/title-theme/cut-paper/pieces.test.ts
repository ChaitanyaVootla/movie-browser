import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Cut, Heap } from "./pieces";

describe("Cut", () => {
  it("comes to rest exactly where it was told to, one way after the other", () => {
    const c = new Cut(createRng(3));
    c.go({ x: -40, turn: 0.5, lift: 1 }, 4, { wait: 2 });
    c.go({}, 5, { after: true });
    for (let i = 0; i < 6; i++) c.tick();
    expect(c.pose).toEqual({ x: -40, y: 0, turn: 0.5, lift: 1 });
    expect(c.busy).toBe(true);
    for (let i = 0; i < 5; i++) c.tick();
    expect(c.pose).toEqual({ x: 0, y: 0, turn: 0, lift: 0 });
    expect(c.busy).toBe(false);
  });
});

describe("Heap", () => {
  it("piles up on the ground, then slides off and is empty", () => {
    const heap = new Heap(6, 20);
    for (let i = 0; i < 8; i++) heap.pour({ x: 100, y: -10, r: 10, turn: 0, wait: i, lie: 12 }, 120);
    expect(heap.list).toHaveLength(6);
    for (let i = 0; i < 16; i++) heap.tick(500);
    const ys = heap.list.map((s) => s.y);
    expect(Math.max(...ys)).toBeLessThan(120);
    expect(new Set(ys).size).toBeGreaterThan(2);
    for (let i = 0; i < 80; i++) heap.tick(500);
    expect(heap.list).toHaveLength(0);
  });
});
