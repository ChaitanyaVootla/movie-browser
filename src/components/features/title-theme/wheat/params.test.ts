import { describe, expect, it } from "vitest";
import { parseWheatParams, WHEAT_DEFAULTS } from "./params";

describe("parseWheatParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseWheatParams(undefined)).toEqual(WHEAT_DEFAULTS);
    expect(parseWheatParams({})).toEqual(WHEAT_DEFAULTS);
    expect(WHEAT_DEFAULTS).toMatchObject({ stalks: 120, height: 0.14, reach: 0.55, dim: 0.4 });
  });

  it("takes valid values, numeric strings included, and clamps the rest", () => {
    expect(parseWheatParams({ stalks: "40", height: 0.3, reach: "0.6", waveEvery: 8 })).toMatchObject({
      stalks: 40,
      height: 0.3,
      reach: 0.6,
      waveEvery: 8,
    });
    expect(parseWheatParams({ stalks: 500, dim: 0, strength: -3 })).toMatchObject({ stalks: 200, dim: 0.15, strength: 0 });
    expect(parseWheatParams({ stalks: 33.6 }).stalks).toBe(34);
    expect(parseWheatParams({ height: "tall", reach: Number.NaN })).toMatchObject({ height: 0.14, reach: 0.55 });
  });
});
