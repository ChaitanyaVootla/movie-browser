import { describe, expect, it } from "vitest";
import { parseSaberParams, SABER_DEFAULTS } from "./params";

describe("parseSaberParams", () => {
  it("uses the defaults when nothing is authored", () => {
    expect(parseSaberParams(undefined)).toEqual(SABER_DEFAULTS);
    expect(parseSaberParams({})).toEqual(SABER_DEFAULTS);
  });

  it("takes valid values, numeric strings included", () => {
    expect(parseSaberParams({ hue: 135, size: "1.2", igniteDelay: "0", unstable: 0.6, faceX: "0.3", faceY: 0.2, faceR: 0.1 })).toEqual({
      hue: 135,
      size: 1.2,
      igniteDelay: 0,
      unstable: 0.6,
      faceX: 0.3,
      faceY: 0.2,
      faceR: 0.1,
    });
  });

  it("clamps out-of-range values", () => {
    expect(parseSaberParams({ hue: 999, size: 9, igniteDelay: -3, unstable: 4, faceR: 2 })).toMatchObject({
      hue: 360,
      size: 1.6,
      igniteDelay: 0,
      unstable: 1,
      faceR: 0.3,
    });
  });

  it("ignores junk", () => {
    expect(parseSaberParams({ hue: "blue", size: "", igniteDelay: "NaN", unstable: "Infinity" })).toEqual(SABER_DEFAULTS);
  });
});
