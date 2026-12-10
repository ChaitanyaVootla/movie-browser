import { describe, expect, it } from "vitest";
import { GOBLET_DEFAULTS, parseGobletParams } from "./params";

describe("parseGobletParams", () => {
  it("defaults when nothing is authored", () => {
    expect(parseGobletParams(undefined)).toEqual(GOBLET_DEFAULTS);
    expect(parseGobletParams({})).toEqual(GOBLET_DEFAULTS);
  });

  it("parses numeric strings and clamps to the ranges", () => {
    expect(parseGobletParams({ size: "1.2", x: 0.3, cooldown: 10 })).toEqual({ size: 1.2, x: 0.3, cooldown: 10 });
    expect(parseGobletParams({ size: 9, x: -1, cooldown: 1 })).toEqual({ size: 1.4, x: 0, cooldown: 6 });
  });

  it("never throws on junk", () => {
    expect(parseGobletParams({ size: "big", x: "", cooldown: Number.NaN })).toEqual(GOBLET_DEFAULTS);
  });
});
