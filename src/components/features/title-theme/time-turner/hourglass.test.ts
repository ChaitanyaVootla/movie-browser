import { describe, expect, it } from "vitest";
import { SAND_FLOOR, GLASS_H, glassRadius, levelTable, NECK_R, sandLevels, stepSand, streamLength } from "./hourglass";

const table = levelTable();

describe("hourglass shape", () => {
  it("is narrow at the neck and widest in each bulb", () => {
    expect(glassRadius(0)).toBeCloseTo(NECK_R, 5);
    expect(glassRadius(GLASS_H * 0.55)).toBeGreaterThan(glassRadius(GLASS_H * 0.1));
    expect(glassRadius(GLASS_H * 0.55)).toBeGreaterThan(glassRadius(GLASS_H));
    expect(glassRadius(-0.3)).toBeCloseTo(glassRadius(0.3), 6);
  });
});

describe("sand levels", () => {
  it("upright: more sand sits higher, and an empty bulb shows none", () => {
    const low = sandLevels(table, 1, 0.2).top;
    const high = sandLevels(table, 1, 0.9).top;
    expect(high).toBeGreaterThan(low);
    expect(sandLevels(table, 1, 0).top).toBeLessThan(0);
  });

  it("upright: the lower bulb's sand is below the neck, the upper bulb's above it", () => {
    const l = sandLevels(table, 1, 0.5);
    expect(l.bottom).toBeLessThan(0);
    expect(l.top).toBeGreaterThan(0);
  });

  it("turned over, the sand that was on top lies at the other end of its bulb", () => {
    // Glass upside down: the +y bulb is now the lower one; its sand top is below its
    // highest point in local terms (dot(p, up) with up = -y is negative there).
    const over = sandLevels(table, -1, 0.5);
    expect(over.top).toBeLessThan(0);
    expect(over.bottom).toBeGreaterThan(0);
  });

  it("is monotonic in fill at any tilt", () => {
    for (const upY of [1, 0.5, 0, -0.5, -1]) {
      let prev = -Infinity;
      for (let f = 0; f <= 1.0001; f += 0.1) {
        const d = sandLevels(table, upY, f).top;
        expect(d).toBeGreaterThanOrEqual(prev - 1e-6);
        prev = d;
      }
    }
  });
});

describe("stepSand", () => {
  it("falls from the higher bulb to the lower one", () => {
    const a = stepSand(0.6, 1, 1, 0.1);
    expect(a.frac).toBeLessThan(0.6);
    expect(a.flow).toBeGreaterThan(0);
    const b = stepSand(0.6, -1, 1, 0.1);
    expect(b.frac).toBeGreaterThan(0.6);
  });

  it("does not run when the glass lies on its side", () => {
    expect(stepSand(0.6, 0.1, 1, 0.1).frac).toBe(0.6);
  });

  it("climbs when time runs backwards", () => {
    const up = stepSand(0.4, 1, -1, 0.1);
    expect(up.frac).toBeGreaterThan(0.4);
    expect(up.flow).toBeLessThan(0);
  });

  it("slows to a stop before the emptying bulb is bare", () => {
    expect(stepSand(SAND_FLOOR, 1, 1, 0.1).flow).toBe(0);
    expect(stepSand(SAND_FLOOR + 0.05, 1, 1, 0.1).flow).toBeLessThan(stepSand(0.6, 1, 1, 0.1).flow);
  });

  it("stops when the source bulb is empty", () => {
    expect(stepSand(0, 1, 1, 0.1)).toEqual({ frac: 0, flow: 0 });
    expect(stepSand(1, 1, -1, 0.1)).toEqual({ frac: 1, flow: 0 });
  });
});

describe("streamLength", () => {
  it("runs from the neck down to the sand in the lower bulb", () => {
    const l = sandLevels(table, 1, 0.5);
    const len = streamLength([0, 1, 0], l.bottom);
    expect(len).toBeGreaterThan(0.1);
    expect(len).toBeLessThanOrEqual(-l.bottom + 1e-9);
  });

  it("is short when the glass is steeply tilted (it meets the wall)", () => {
    const tilted: [number, number, number] = [Math.sin(1.1), Math.cos(1.1), 0];
    expect(streamLength(tilted, -0.5)).toBeLessThan(0.2);
  });
});
