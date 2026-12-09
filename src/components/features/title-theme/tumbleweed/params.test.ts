import { describe, expect, it } from "vitest";
import { TUMBLEWEED_DEFAULTS, parseTumbleweedParams } from "./params";

describe("parseTumbleweedParams", () => {
  it("returns the defaults for no params", () => {
    expect(parseTumbleweedParams(undefined)).toEqual(TUMBLEWEED_DEFAULTS);
    expect(parseTumbleweedParams({})).toEqual(TUMBLEWEED_DEFAULTS);
  });

  it("ignores junk without throwing", () => {
    const p = parseTumbleweedParams({ horizon: "abc", ground: "", minGap: "NaN", strength: "Infinity" });
    expect(p.horizon).toBe(TUMBLEWEED_DEFAULTS.horizon);
    expect(p.ground).toBe(TUMBLEWEED_DEFAULTS.ground);
    expect(p.minGap).toBe(TUMBLEWEED_DEFAULTS.minGap);
    expect(p.strength).toBe(TUMBLEWEED_DEFAULTS.strength);
  });

  it("accepts numeric strings and clamps", () => {
    const p = parseTumbleweedParams({ horizon: "0.1", strength: 9, minGap: 1, maxGap: 999 });
    expect(p.horizon).toBe(0.3);
    expect(p.strength).toBe(2);
    expect(p.minGap).toBe(4);
    expect(p.maxGap).toBe(60);
  });

  it("keeps the ground below the horizon by moving the ground", () => {
    const p = parseTumbleweedParams({ horizon: 0.8, ground: 0.6 });
    expect(p.horizon).toBe(0.8);
    expect(p.ground).toBeCloseTo(0.86);
  });

  it("swaps a reversed subject span", () => {
    const p = parseTumbleweedParams({ subjectLeft: 0.7, subjectRight: 0.2 });
    expect(p.subjectLeft).toBe(0.2);
    expect(p.subjectRight).toBe(0.7);
  });

  it("reads wind as a direction", () => {
    expect(parseTumbleweedParams({ wind: -0.3 }).wind).toBe(-1);
    expect(parseTumbleweedParams({ wind: 0 }).wind).toBe(1);
    expect(parseTumbleweedParams({ wind: "-1" }).wind).toBe(-1);
  });

  it("keeps maxGap at least a second over minGap", () => {
    const p = parseTumbleweedParams({ minGap: 30, maxGap: 10 });
    expect(p.minGap).toBe(30);
    expect(p.maxGap).toBe(31);
  });
});
