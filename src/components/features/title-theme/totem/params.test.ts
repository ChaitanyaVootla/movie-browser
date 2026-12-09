import { describe, expect, it } from "vitest";
import { TOTEM_DEFAULTS, parseTotemParams } from "./params";

describe("parseTotemParams", () => {
  it("takes the defaults for nothing", () => {
    expect(parseTotemParams(undefined)).toEqual(TOTEM_DEFAULTS);
    expect(parseTotemParams({})).toEqual(TOTEM_DEFAULTS);
  });

  it("reads numbers and numeric strings", () => {
    expect(parseTotemParams({ size: 1.2, pace: "1.5", depth: "0.4" })).toEqual({ size: 1.2, pace: 1.5, depth: 0.4 });
  });

  it("clamps out-of-range values", () => {
    expect(parseTotemParams({ size: 9, pace: 0, depth: -3 })).toEqual({ size: 1.6, pace: 0.5, depth: 0 });
  });

  it("never throws on junk", () => {
    expect(parseTotemParams({ size: "big", pace: "", depth: Number.NaN })).toEqual(TOTEM_DEFAULTS);
    expect(parseTotemParams({ size: Number.POSITIVE_INFINITY })).toEqual(TOTEM_DEFAULTS);
  });
});
