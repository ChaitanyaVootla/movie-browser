import { describe, expect, it } from "vitest";
import { parseTesseractParams, TESSERACT_DEFAULTS } from "./params";

describe("parseTesseractParams", () => {
  it("defaults when nothing is authored", () => {
    expect(parseTesseractParams(undefined)).toEqual(TESSERACT_DEFAULTS);
    expect(parseTesseractParams({})).toEqual(TESSERACT_DEFAULTS);
  });

  it("reads numbers and numeric strings, and clamps", () => {
    expect(parseTesseractParams({ size: 1.2, energy: "0.8", seed: "7" })).toEqual({ size: 1.2, energy: 0.8, seed: 7 });
    expect(parseTesseractParams({ size: 9, energy: -3 })).toMatchObject({ size: 1.5, energy: 0.5 });
    expect(parseTesseractParams({ size: 0.1, energy: 4, seed: 1e9 })).toEqual({ size: 0.7, energy: 1.5, seed: 10000 });
    expect(parseTesseractParams({ seed: 12.6 }).seed).toBe(13);
  });

  it("never throws on junk", () => {
    expect(parseTesseractParams({ size: "big", energy: "", seed: Number.NaN })).toEqual(TESSERACT_DEFAULTS);
    expect(parseTesseractParams({ size: Number.POSITIVE_INFINITY })).toEqual(TESSERACT_DEFAULTS);
  });
});
