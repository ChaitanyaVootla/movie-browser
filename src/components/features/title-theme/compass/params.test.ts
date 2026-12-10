import { describe, expect, it } from "vitest";
import { COMPASS_DEFAULTS, parseCompassParams } from "./params";

describe("parseCompassParams", () => {
  it("defaults when nothing is authored", () => {
    expect(parseCompassParams(undefined)).toEqual(COMPASS_DEFAULTS);
    expect(parseCompassParams({})).toEqual(COMPASS_DEFAULTS);
  });
  it("clamps and parses strings", () => {
    const p = parseCompassParams({ size: 9, damping: "0.01", swing: "1.2", wantX: -3, wear: "x" });
    expect(p.size).toBe(1.4);
    expect(p.damping).toBe(0.08);
    expect(p.swing).toBe(1.2);
    expect(p.wantX).toBe(0);
    expect(p.wear).toBe(COMPASS_DEFAULTS.wear);
  });
  it("never throws on junk", () => {
    expect(() => parseCompassParams({ size: "", damping: Number.NaN, swing: Infinity })).not.toThrow();
    expect(parseCompassParams({ swing: Infinity }).swing).toBe(COMPASS_DEFAULTS.swing);
  });
});
