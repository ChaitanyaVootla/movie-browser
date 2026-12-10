import { describe, expect, it } from "vitest";
import { BRIEFCASE_DEFAULTS, parseBriefcaseParams } from "./params";

describe("briefcase params", () => {
  it("gives the defaults for nothing or rubbish", () => {
    expect(parseBriefcaseParams(undefined)).toEqual(BRIEFCASE_DEFAULTS);
    expect(parseBriefcaseParams({ hold: "long" })).toEqual(BRIEFCASE_DEFAULTS);
  });
  it("clamps authored values", () => {
    expect(parseBriefcaseParams({ size: 3, hold: 0, leak: 2, rest: 1 })).toEqual({ size: 1.4, hold: 0.8, leak: 0.7, rest: 4 });
  });
});
