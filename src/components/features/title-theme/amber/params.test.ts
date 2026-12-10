import { describe, expect, it } from "vitest";
import { AMBER_DEFAULTS, parseAmberParams } from "./params";

describe("amber params", () => {
  it("gives the defaults for nothing or rubbish", () => {
    expect(parseAmberParams(undefined)).toEqual(AMBER_DEFAULTS);
    expect(parseAmberParams({ size: "x", rest: Infinity })).toEqual(AMBER_DEFAULTS);
  });
  it("clamps authored values", () => {
    expect(parseAmberParams({ size: 0.1, rest: 99, reach: "1" })).toEqual({ size: 0.7, rest: 20, reach: 1 });
  });
});
