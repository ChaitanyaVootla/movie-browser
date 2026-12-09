import { describe, expect, it } from "vitest";
import { HUD_DEFAULTS, parseHudParams } from "./params";

describe("parseHudParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseHudParams(undefined)).toEqual(HUD_DEFAULTS);
    expect(parseHudParams({})).toEqual(HUD_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseHudParams({ size: 1.2, homeX: "0.4", homeY: 0.3, suitX: "0.5", glideEvery: "12" })).toEqual({
      size: 1.2,
      homeX: 0.4,
      homeY: 0.3,
      suitX: 0.5,
      glideEvery: 12,
    });
  });

  it("clamps out-of-range values", () => {
    expect(parseHudParams({ size: 9, homeX: -1, homeY: 4, suitX: 2, glideEvery: 1 })).toEqual({
      size: 1.6,
      homeX: 0,
      homeY: 1,
      suitX: 1,
      glideEvery: 4,
    });
  });

  it("ignores junk", () => {
    expect(parseHudParams({ size: "big", homeX: "", homeY: Number.NaN, glideEvery: Infinity })).toEqual(HUD_DEFAULTS);
  });
});
