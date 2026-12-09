import { describe, expect, it } from "vitest";
import { MIXTAPE_DEFAULTS, parseMixtapeParams } from "./params";

describe("parseMixtapeParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseMixtapeParams(undefined)).toEqual(MIXTAPE_DEFAULTS);
    expect(parseMixtapeParams({})).toEqual({ size: 1, vol: 1, start: 0.35, roll: 7 });
  });
  it("takes valid values, numeric strings included, and rounds the volume", () => {
    expect(parseMixtapeParams({ size: "1.2", vol: "2", start: 0.5, roll: -4 })).toEqual({ size: 1.2, vol: 2, start: 0.5, roll: -4 });
    expect(parseMixtapeParams({ vol: 2.6 }).vol).toBe(3);
  });
  it("clamps out-of-range values", () => {
    expect(parseMixtapeParams({ size: 9, vol: 9, start: 2, roll: 90 })).toEqual({ size: 1.5, vol: 3, start: 0.95, roll: 20 });
    expect(parseMixtapeParams({ size: 0, vol: -1, start: -1, roll: -90 })).toEqual({ size: 0.6, vol: 1, start: 0.05, roll: -20 });
  });
  it("falls back on junk and never throws", () => {
    expect(parseMixtapeParams({ size: NaN, vol: "abc", start: "", roll: Infinity })).toEqual(MIXTAPE_DEFAULTS);
  });
});
