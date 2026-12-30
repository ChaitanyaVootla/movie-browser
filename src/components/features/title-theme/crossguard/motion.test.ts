import { describe, expect, it } from "vitest";
import { hiss, overload, OVERLOAD, REST } from "./motion";

describe("crossguard fire", () => {
  it("is itself before a click and after the overload", () => {
    expect(overload(-1)).toEqual(REST);
    expect(overload(OVERLOAD.end)).toEqual(REST);
  });
  it("swells, goes out, and strikes again: the blade first, then each vent", () => {
    const top = overload(OVERLOAD.swell - 0.01);
    expect(top.rage).toBeGreaterThan(2);
    expect(top.left).toBeGreaterThan(1.5);
    const dead = overload((OVERLOAD.gutter + OVERLOAD.strike) / 2);
    expect([dead.len, dead.left, dead.right, dead.power]).toEqual([0, 0, 0, 0]);
    expect(dead.ember).toBeGreaterThan(0);
    const first = overload(OVERLOAD.strike + 0.15);
    expect(first.len).toBeGreaterThan(0.9);
    expect(first.left).toBe(0);
    const second = overload(OVERLOAD.strike + 0.27);
    expect(second.left).toBeGreaterThan(0.5);
    expect(second.right).toBe(0);
  });
  it("comes back to rest without a jump, and never goes negative", () => {
    const e = overload(OVERLOAD.end - 0.001);
    for (const k of ["len", "left", "right", "power", "rage", "smoke", "shake"] as const) expect(Math.abs(e[k] - REST[k])).toBeLessThan(0.02);
    for (let t = 0; t < OVERLOAD.end; t += 0.01) for (const v of Object.values(overload(t))) expect(v).toBeGreaterThanOrEqual(0);
  });
  it("hisses within bounds", () => {
    for (let t = 0; t < 40; t += 0.037) expect(Math.abs(hiss(t))).toBeLessThanOrEqual(1);
  });
});
