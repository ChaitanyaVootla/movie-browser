import { describe, expect, it } from "vitest";
import { BALLOONS_DEFAULTS, parseBalloonsParams } from "./params";

describe("parseBalloonsParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseBalloonsParams(undefined)).toEqual(BALLOONS_DEFAULTS);
    expect(parseBalloonsParams({})).toEqual(BALLOONS_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseBalloonsParams({ size: "1.2", count: 12, sway: 0.5, escapeMin: "30", escapeMax: 60 })).toMatchObject({
      size: 1.2,
      count: 12,
      sway: 0.5,
      escapeMin: 30,
      escapeMax: 60,
    });
  });

  it("clamps, rounds the count, and never throws on junk", () => {
    const p = parseBalloonsParams({ size: 9, count: 40.6, sway: -3, faceR: "x", escapeMin: 1 });
    expect(p.size).toBe(1.5);
    expect(p.count).toBe(18);
    expect(p.sway).toBe(0);
    expect(p.faceR).toBe(BALLOONS_DEFAULTS.faceR);
    expect(p.escapeMin).toBe(8);
    expect(parseBalloonsParams({ count: 10.4 }).count).toBe(10);
  });

  it("keeps escapeMax at or above escapeMin, and side is -1 or 1", () => {
    expect(parseBalloonsParams({ escapeMin: 50, escapeMax: 20 })).toMatchObject({ escapeMin: 50, escapeMax: 50 });
    expect(parseBalloonsParams({ side: -0.3 }).side).toBe(-1);
    expect(parseBalloonsParams({ side: 0 }).side).toBe(1);
  });
});
