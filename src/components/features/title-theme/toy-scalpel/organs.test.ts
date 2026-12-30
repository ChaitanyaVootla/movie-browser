import { describe, expect, it } from "vitest";
import { ellipsoid, section } from "./contours";
import { ORGANS, organLines } from "./organs";

describe("toy-scalpel drawings", () => {
  it("a plane cuts a ball in one closed ring", () => {
    const [ring, ...rest] = section(ellipsoid([0, 0, 0], [0.5, 0.5, 0.5]), [0, 0.3, 0], [1, 0, 0], [0, 0, 1], 1, 32);
    expect(rest).toHaveLength(0);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
    for (const p of ring) expect(Math.hypot(p[0], p[2])).toBeCloseTo(0.4, 1);
  });
  it.each(ORGANS)("%s: every line is finite, inside the picture and drawn within its time", (name) => {
    const lines = organLines(name);
    const segments = lines.reduce((n, l) => n + l.points.length - 1, 0);
    expect(lines.length).toBeGreaterThan(40);
    expect(segments).toBeLessThan(9000);
    for (const l of lines) {
      expect(l.from).toBeGreaterThanOrEqual(0);
      expect(l.to).toBeLessThanOrEqual(1.0001);
      expect(l.to).toBeGreaterThan(l.from);
      if (l.normals) expect(l.normals).toHaveLength(l.points.length);
      for (const p of l.points) for (const c of p) expect(Math.abs(c)).toBeLessThan(1.35);
    }
  });
});
