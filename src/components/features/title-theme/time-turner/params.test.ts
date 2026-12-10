import { describe, expect, it } from "vitest";
import { parseTurnerParams, TURNER_DEFAULTS } from "./params";

describe("parseTurnerParams", () => {
  it("defaults", () => {
    expect(parseTurnerParams(undefined)).toEqual(TURNER_DEFAULTS);
    expect(parseTurnerParams({})).toEqual(TURNER_DEFAULTS);
  });

  it("reads numbers and numeric strings, and clamps", () => {
    expect(parseTurnerParams({ speed: 1.5 }).speed).toBe(1.5);
    expect(parseTurnerParams({ speed: "9" }).speed).toBe(2);
    expect(parseTurnerParams({ speed: 0 }).speed).toBe(0.5);
    expect(parseTurnerParams({ sand: "0.2" }).sand).toBe(0.2);
    expect(parseTurnerParams({ sand: -1 }).sand).toBe(0);
  });

  it("never throws on junk", () => {
    expect(parseTurnerParams({ speed: "fast", sand: "" })).toEqual(TURNER_DEFAULTS);
    expect(parseTurnerParams({ speed: Number.NaN, sand: Number.POSITIVE_INFINITY })).toEqual(TURNER_DEFAULTS);
  });
});
