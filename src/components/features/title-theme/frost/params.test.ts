import { describe, expect, it } from "vitest";
import { FROST_DEFAULTS, parseFrostParams } from "./params";

describe("parseFrostParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseFrostParams(undefined)).toEqual(FROST_DEFAULTS);
    expect(parseFrostParams({})).toEqual(FROST_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseFrostParams({ size: 1.2, reach: "0.4", every: "30", strength: 0.8 })).toEqual({
      size: 1.2,
      reach: 0.4,
      every: 30,
      strength: 0.8,
    });
  });

  it("clamps and ignores junk", () => {
    expect(parseFrostParams({ size: 9, reach: 0.9, every: 1, strength: "x" })).toEqual({
      size: 1.4,
      reach: 0.5,
      every: 12,
      strength: FROST_DEFAULTS.strength,
    });
    expect(parseFrostParams({ size: Number.NaN, reach: "" })).toMatchObject({ size: 1, reach: 0.45 });
  });
});
