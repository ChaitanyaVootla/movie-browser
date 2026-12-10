import { describe, expect, it } from "vitest";
import { buildCup, cupProfile, KIND } from "./cup";

describe("cup", () => {
  it("is a goblet: wide lip, narrow stem, broad foot", () => {
    expect(cupProfile(0.02)).toBeGreaterThan(0.95);
    expect(cupProfile(0.7)).toBeLessThan(0.3);
    expect(cupProfile(0.98)).toBeGreaterThan(0.7);
    expect(cupProfile(0.98)).toBeLessThan(cupProfile(0.02));
  });

  it("draws a lit-ready body, a rim and a cavity", () => {
    const c = buildCup(96, 98, 7);
    expect(c.h).toBeGreaterThan(98);
    const kinds = new Set<number>();
    for (let i = 3; i < c.normal.length; i += 4) kinds.add(c.normal[i]);
    expect(kinds.has(KIND.cavity)).toBe(true);
    expect(kinds.has(KIND.rim)).toBe(true);
    expect(kinds.has(KIND.body)).toBe(true);
    // The rim's centre is cavity; the corners are empty.
    const at = (x: number, y: number) => c.normal[(y * c.w + x) * 4 + 3];
    expect(at(48, c.rimY)).toBe(KIND.cavity);
    expect(c.albedo[3]).toBe(0);
    // The stem is narrower than the lip.
    const row = (v: number) => Math.round(c.rimY + v * 98);
    let stem = 0;
    let lip = 0;
    for (let x = 0; x < c.w; x++) {
      if (c.albedo[(row(0.7) * c.w + x) * 4 + 3] > 0) stem++;
      if (c.albedo[(row(0.03) * c.w + x) * 4 + 3] > 0) lip++;
    }
    expect(stem).toBeLessThan(lip * 0.4);
    // Dark, old wood.
    let sum = 0;
    let n = 0;
    for (let i = 0; i < c.albedo.length; i += 4) {
      if (c.albedo[i + 3] === 255) {
        sum += c.albedo[i];
        n++;
      }
    }
    expect(sum / n).toBeLessThan(90);
  });
});
