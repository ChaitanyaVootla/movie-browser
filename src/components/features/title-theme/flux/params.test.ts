import { describe, expect, it } from "vitest";
import { FLUX_DEFAULTS, parseFluxParams } from "./params";

describe("parseFluxParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseFluxParams(undefined)).toEqual(FLUX_DEFAULTS);
    expect(parseFluxParams({})).toEqual(FLUX_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseFluxParams({ size: 1.2, pace: "1.5", cooldown: "8" })).toEqual({ size: 1.2, pace: 1.5, cooldown: 8 });
  });

  it("clamps out-of-range values and ignores junk", () => {
    expect(parseFluxParams({ size: 9, pace: 0, cooldown: 100 })).toEqual({ size: 1.5, pace: 0.5, cooldown: 20 });
    expect(parseFluxParams({ size: "big", pace: "", cooldown: Number.NaN })).toEqual(FLUX_DEFAULTS);
  });
});
