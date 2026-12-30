import { describe, expect, it } from "vitest";
import { createRng, letterTops } from "../kit";
import { layFlakes } from "./flakes";
import { chooseTracks, runDown, type Letters } from "./trace";

/** An upright and a ring, 120 x 80. */
const letters = (): Letters => {
  const w = 120, h = 80, alpha = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const r = Math.hypot(x - 80, y - 40);
      if ((x >= 10 && x < 18) || (r > 27 && r < 36)) alpha[y * w + x] = 255;
    }
  return { alpha, w, h, scale: 1 };
};
describe("glitter-tears tracks", () => {
  it("a tear keeps to the upright, then hangs free under it", () => {
    const t = runDown(letters(), 12, 0, 12, createRng(1));
    expect(t.free).toBe(80);
    expect(t.points).toHaveLength(92);
    expect(t.points[60].x).toBeCloseTo(13.5, 0);
  });
  it("on a bowl it follows the stroke round, never through the hole", () => {
    const l = letters(), t = runDown(l, 55, 16, 0, createRng(2));
    expect(t.free).toBeGreaterThan(35);
    for (const p of t.points) expect(Math.hypot(p.x - 80, p.y - 40)).toBeGreaterThan(24);
  });
  it("tears stay apart and above the floor; flakes lie on or just by the letters", () => {
    const l = letters(), tops = letterTops(l.alpha, l.w, l.h, { depth: 3 });
    const tracks = chooseTracks(l, tops, { count: 6, apart: 9, size: 1, floor: 96 }, createRng(3));
    expect(tracks.length).toBeGreaterThan(2);
    for (const t of tracks) expect(t.points[t.points.length - 1].y).toBeLessThanOrEqual(96.5);
    const flakes = layFlakes({ size: 1, width: 120, tops, letters: l, tracks }, createRng(4));
    expect(flakes.length).toBeGreaterThan(500);
    expect(flakes.length).toBeLessThan(6000);
    for (const f of flakes) {
      expect(f.y).toBeGreaterThan(-9);
      expect(f.y).toBeLessThan(99);
    }
  });
});
