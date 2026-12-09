import { describe, expect, it } from "vitest";
import { createRng } from "./pen";
import { boundsOf, heartStrokes, inkLength, polyline, scribbleStrokes, starStrokes, stickmanStrokes } from "./shapes";

describe("doodle shapes", () => {
  it("draws a heart as one line that closes past its start", () => {
    const [h] = heartStrokes(100, 50, 80, 90, createRng(3));
    const b = boundsOf([h]);
    expect(b.w).toBeGreaterThan(70);
    expect(b.h).toBeGreaterThan(75);
    // The tip is at the bottom, near the middle.
    const tip = h.pts.reduce((a, p) => (p[1] > a[1] ? p : a));
    expect(Math.abs(tip[0] - 100)).toBeLessThan(10);
  });

  it("scribbles out the whole box with three zigzags", () => {
    const s = scribbleStrokes(10, 20, 100, 60, createRng(4));
    expect(s).toHaveLength(3);
    const b = boundsOf(s);
    expect(b.x).toBeLessThan(16);
    expect(b.x + b.w).toBeGreaterThan(104);
    expect(b.y).toBeLessThan(28);
    expect(b.y + b.h).toBeGreaterThan(72);
  });

  it("waves: the two wave drawings differ, and the figure covers his eyes", () => {
    const a = stickmanStrokes(0, 100, 90, "wave-a");
    const b = stickmanStrokes(0, 100, 90, "wave-b");
    expect(a).not.toEqual(b);
    expect(a.filter((s) => s.ink === "white")).toHaveLength(2);
    expect(stickmanStrokes(0, 100, 90, "cover").filter((s) => s.ink === "white")).toHaveLength(0);
    // Feet on the ground line.
    expect(boundsOf(a).y + boundsOf(a).h).toBeCloseTo(100, 0);
  });

  it("gives the star white sparkle ticks", () => {
    const s = starStrokes(0, 0, 17, createRng(1));
    expect(s.some((x) => x.ink === "white")).toBe(true);
    expect(inkLength(s)).toBeGreaterThan(150);
  });

  it("keeps a polyline's corners", () => {
    const p = polyline([[0, 0], [10, 0], [10, 10]], 3);
    expect(p).toContainEqual([10, 0]);
    expect(p[p.length - 1]).toEqual([10, 10]);
  });
});
