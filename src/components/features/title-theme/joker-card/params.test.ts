import { describe, expect, it } from "vitest";
import { JOKER_CARD_DEFAULTS, parseJokerCardParams } from "./params";

describe("parseJokerCardParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseJokerCardParams(undefined)).toEqual(JOKER_CARD_DEFAULTS);
    expect(parseJokerCardParams({})).toEqual(JOKER_CARD_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseJokerCardParams({ size: 1.3, rest: "7", burn: 2, gapMin: "10", gapMax: 20 })).toMatchObject({
      size: 1.3,
      rest: 7,
      burn: 2,
      gapMin: 10,
      gapMax: 20,
    });
  });

  it("clamps out-of-range values and ignores garbage", () => {
    expect(parseJokerCardParams({ size: 9, rest: -3, burn: "x", gapMin: 1, bandLeft: -1 })).toMatchObject({
      size: 1.8,
      rest: 1,
      burn: JOKER_CARD_DEFAULTS.burn,
      gapMin: 2,
      bandLeft: 0,
    });
    expect(parseJokerCardParams({ size: Number.NaN, rest: Number.POSITIVE_INFINITY, gapMax: " " })).toMatchObject({
      size: 1,
      rest: 5,
      gapMax: 15,
    });
  });

  it("keeps the gap ordered and the band at least a tenth wide", () => {
    expect(parseJokerCardParams({ gapMin: 30, gapMax: 10 })).toMatchObject({ gapMin: 30, gapMax: 30 });
    const p = parseJokerCardParams({ bandLeft: 0.5, bandRight: 0.2 });
    expect(p.bandRight - p.bandLeft).toBeCloseTo(0.1);
  });
});
