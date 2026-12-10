import { describe, expect, it } from "vitest";
import { DIARY_DEFAULTS, parseDiaryParams } from "./params";

describe("parseDiaryParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseDiaryParams(undefined)).toEqual(DIARY_DEFAULTS);
    expect(parseDiaryParams({})).toEqual(DIARY_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseDiaryParams({ size: 1.2, tilt: "4", every: "20", first: 3, x: 0.3, phoneX: "0.5" })).toEqual({
      size: 1.2,
      tilt: 4,
      every: 20,
      first: 3,
      x: 0.3,
      phoneX: 0.5,
    });
  });

  it("clamps out-of-range values and ignores junk", () => {
    expect(parseDiaryParams({ size: 9, tilt: -90, every: 1, first: 99, x: -1, phoneX: 2 })).toEqual({
      size: 1.5,
      tilt: -15,
      every: 8,
      first: 30,
      x: 0.05,
      phoneX: 0.85,
    });
    expect(parseDiaryParams({ size: "big", tilt: "", every: Number.NaN, first: Number.POSITIVE_INFINITY })).toMatchObject({
      size: DIARY_DEFAULTS.size,
      tilt: DIARY_DEFAULTS.tilt,
      every: DIARY_DEFAULTS.every,
      first: DIARY_DEFAULTS.first,
    });
  });
});
