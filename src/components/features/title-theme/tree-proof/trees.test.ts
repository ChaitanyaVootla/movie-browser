import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { branchOut, cornersOf, drawTree, FLAT, homesOf, TREES, withKnots } from "./trees";

describe("drawTree", () => {
  it("draws ten points and nine lines, and no point has just two of them", () => {
    for (let kind = 0; kind < TREES; kind++) {
      const lines = drawTree(kind, createRng(3 + kind));
      const count = new Map<string, number>();
      for (const p of lines.flat()) {
        const key = `${p.x.toFixed(4)} ${p.y.toFixed(4)}`;
        count.set(key, (count.get(key) ?? 0) + 1);
        expect(Math.abs(p.x)).toBeLessThan(1.001);
        expect(Math.abs(p.y)).toBeLessThan(FLAT + 0.001);
      }
      expect(lines).toHaveLength(9);
      expect(count.size).toBe(10);
      expect([...count.values()]).not.toContain(2);
    }
  });
});

describe("homesOf", () => {
  it("finds free places that do not overlap", () => {
    const homes = homesOf({ left: 0, top: 0, width: 600, height: 300 }, (x, y) => Math.hypot(x - 300, y - 150) - 80, 30, 80, 6);
    expect(homes.length).toBeGreaterThan(3);
    homes.forEach((a, i) => {
      expect(Math.hypot(a.x - 300, a.y - 150)).toBeGreaterThan(80 + a.r * 0.99);
      for (const b of homes.slice(i + 1)) expect(Math.hypot(a.x - b.x, (a.y - b.y) / FLAT)).toBeGreaterThan(a.r + b.r);
    });
  });
});

describe("a line drawn by the hand", () => {
  const line = Array.from({ length: 41 }, (_, i) => ({ x: i * 5, y: Math.sin(i) * 2 }));
  it("keeps its ends, loses its shaking and gets knots to grow from", () => {
    const corners = cornersOf(line, 9);
    expect(corners).toHaveLength(2);
    expect(withKnots(corners, 95)).toHaveLength(3);
  });
  it("branches at every knot and only where there is room", () => {
    const trunk = withKnots(cornersOf(line, 9), 95);
    expect(branchOut(trunk, 30, createRng(1), () => true)).toHaveLength(7);
    expect(branchOut(trunk, 30, createRng(1), (p) => p.y > 0).every(([, to]) => to.y > 0)).toBe(true);
  });
});
