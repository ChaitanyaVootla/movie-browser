import { describe, expect, it } from "vitest";
import { parseSlingRingParams, SLING_RING_DEFAULTS } from "./params";

describe("parseSlingRingParams", () => {
  it("takes the defaults for missing or unusable values", () => {
    expect(parseSlingRingParams(undefined)).toEqual(SLING_RING_DEFAULTS);
    expect(parseSlingRingParams({ size: "x", sparks: Number.NaN })).toEqual(SLING_RING_DEFAULTS);
  });

  it("clamps authored values", () => {
    const p = parseSlingRingParams({ size: 2, phoneSize: 0, sparks: "9", faceR: -1 });
    expect(p.size).toBe(0.3);
    expect(p.phoneSize).toBe(0.15);
    expect(p.sparks).toBe(2);
    expect(p.faceR).toBe(0);
  });

  it("keeps the ranges ordered", () => {
    const p = parseSlingRingParams({ openMin: 20, openMax: 8, restMin: 9, restMax: 4, figureX0: 0.7, figureX1: 0.2 });
    expect(p.openMax).toBe(20);
    expect(p.restMax).toBe(9);
    expect(p.figureX1).toBe(0.7);
  });
});
