import { describe, expect, it } from "vitest";
import { MODEL_FULL, MODEL_LITE, buildTumbleweed } from "./model";
import { mapImage, positionFraction } from "./layout";

describe("buildTumbleweed", () => {
  it("is deterministic for a seed", () => {
    const a = buildTumbleweed(1396);
    const b = buildTumbleweed(1396);
    expect(Array.from(a.points)).toEqual(Array.from(b.points));
    expect(buildTumbleweed(7).points).not.toEqual(a.points);
  });

  it("stays inside a slightly fuzzy unit ball, with valid segments", () => {
    const m = buildTumbleweed(2008, MODEL_FULL);
    const n = m.points.length / 3;
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(m.points[i * 3], m.points[i * 3 + 1], m.points[i * 3 + 2]);
      expect(r).toBeLessThan(1.25);
      expect(Number.isFinite(r)).toBe(true);
    }
    for (const idx of m.segments) expect(idx).toBeLessThan(n);
    expect(m.segments.length / 2).toBeGreaterThan(300);
  });

  it("the lite model is about half the work", () => {
    const full = buildTumbleweed(505, MODEL_FULL).segments.length;
    const lite = buildTumbleweed(505, MODEL_LITE).segments.length;
    expect(lite).toBeLessThan(full * 0.65);
  });
});

describe("layout helpers", () => {
  it("parses object-position tokens", () => {
    expect(positionFraction("60%")).toBe(0.6);
    expect(positionFraction("left")).toBe(0);
    expect(positionFraction("bottom")).toBe(1);
    expect(positionFraction("center")).toBe(0.5);
    expect(positionFraction("12px")).toBe(0.5);
    expect(positionFraction(undefined, 0.2)).toBe(0.2);
  });

  it("maps image fractions straight through an uncropped box", () => {
    const m = mapImage({ left: 470, top: 0, width: 960, height: 540 }, 1920, 1080, false, 0.5, 0.5);
    expect(m.x(0.5)).toBe(950);
    expect(m.y(0.95)).toBeCloseTo(513);
  });

  it("maps through object-fit cover with the focal position", () => {
    // A 16:9 image in a square box: the width is cropped, 60% from the left.
    const m = mapImage({ left: 0, top: 0, width: 100, height: 100 }, 160, 90, true, 0.6, 0.5);
    // scale = 100/90, drawn width 177.8, offset (100-177.8)*0.6 = -46.7
    expect(m.x(0)).toBeCloseTo(-46.67, 1);
    expect(m.y(1)).toBeCloseTo(100);
  });
});
