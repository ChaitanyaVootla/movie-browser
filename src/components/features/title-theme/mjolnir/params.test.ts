import { describe, expect, it } from "vitest";
import { MJOLNIR_DEFAULTS, parseMjolnirParams } from "./params";

describe("parseMjolnirParams", () => {
  it("gives the defaults for missing params", () => {
    expect(parseMjolnirParams(undefined)).toEqual(MJOLNIR_DEFAULTS);
    expect(MJOLNIR_DEFAULTS).toEqual({ size: 1, boltMin: 10, boltMax: 16, cooldown: 3, perch: 1 });
  });
  it("clamps, parses strings and never throws", () => {
    const p = parseMjolnirParams({ size: "9", boltMin: -3, cooldown: "x", perch: 0.4 });
    expect(p.size).toBe(1.4);
    expect(p.boltMin).toBe(4);
    expect(p.cooldown).toBe(3);
    expect(p.perch).toBe(0.4);
  });
  it("keeps the longest quiet at least the shortest", () => {
    expect(parseMjolnirParams({ boltMin: 30, boltMax: 12 }).boltMax).toBe(30);
  });
});
