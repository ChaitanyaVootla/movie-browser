import { describe, expect, it } from "vitest";
import { growTree, makeNet } from "./tree";

const chance = () => {
  let s = 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

describe("the figure", () => {
  const rng = chance();
  const net = makeNet({ x0: 0, y0: 0, x1: 600, y1: 280 }, 4000, rng);
  it("grows outward from its root and stays in reach", () => {
    const twigs = growTree(net, { roots: [{ x: 300, y: 140 }], reach: 200 }, rng);
    expect(twigs.length).toBeGreaterThan(300);
    for (let i = 1; i < twigs.length; i++) expect(twigs[i].at).toBeGreaterThanOrEqual(twigs[i - 1].at);
    const far = Math.max(...twigs.map((t) => Math.hypot(t.x1 - 300, t.y1 - 140)));
    expect(far).toBeGreaterThan(70);
    expect(far).toBeLessThan(400);
  });
  it("comes to something wherever it is touched", () => {
    for (let x = 30; x < 600; x += 60) expect(growTree(net, { roots: [{ x, y: 90 }], reach: 200 }, rng).length).toBeGreaterThan(120);
  });
  it("is thick at the root and fine at the ends", () => {
    const twigs = growTree(net, { roots: [{ x: 300, y: 140 }], reach: 240 }, rng);
    const mean = (l: typeof twigs) => l.reduce((s, t) => s + t.thick, 0) / l.length;
    expect(mean(twigs.slice(0, 12))).toBeGreaterThan(4 * mean(twigs.slice(-200)));
  });
  it("strikes through to an edge with a trunk", () => {
    const twigs = growTree(net, { roots: [{ x: 300, y: 140 }], reach: 1100, through: [{ x: 598, y: 100 }] }, rng);
    expect(twigs.some((t) => t.thick > 0.5 && t.x1 > 570)).toBe(true);
  });
});
