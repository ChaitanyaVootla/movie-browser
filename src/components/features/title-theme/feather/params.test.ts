import { describe, expect, it } from "vitest";
import { FEATHER_DEFAULTS, parseFeatherParams } from "./params";

describe("parseFeatherParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseFeatherParams(undefined)).toEqual(FEATHER_DEFAULTS);
    expect(parseFeatherParams({})).toEqual(FEATHER_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseFeatherParams({ size: 1.2, gusts: "0.5", landEvery: "90", landX: 0.3 })).toMatchObject({
      size: 1.2,
      gusts: 0.5,
      landEvery: 90,
      landX: 0.3,
    });
    expect(parseFeatherParams({ faceX: "0.6", faceY: 0.2, faceR: 0.12 })).toMatchObject({
      faceX: 0.6,
      faceY: 0.2,
      faceR: 0.12,
    });
  });

  it("clamps out-of-range values", () => {
    expect(parseFeatherParams({ size: 9, gusts: -1, landEvery: 2, landX: 4, faceR: 3 })).toMatchObject({
      size: 1.6,
      gusts: 0,
      landEvery: 20,
      landX: 1,
      faceR: 0.4,
    });
  });

  it("falls back on junk without throwing", () => {
    expect(parseFeatherParams({ size: "big", gusts: "", landEvery: Number.NaN, landX: Infinity })).toMatchObject({
      size: FEATHER_DEFAULTS.size,
      gusts: FEATHER_DEFAULTS.gusts,
      landEvery: FEATHER_DEFAULTS.landEvery,
      landX: FEATHER_DEFAULTS.landX,
    });
  });
});
