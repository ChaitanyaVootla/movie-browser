import { describe, expect, it } from "vitest";
import { createRock, flood, FLOOD, FLOOD_S, MUD_S, stepRock, TOP, wash, waterAt } from "./motion";
import { parseScholarRockParams, SCHOLAR_ROCK_DEFAULTS } from "./params";

describe("scholar's rock", () => {
  it("is the still thing: nothing moves without a flood", () => {
    expect(stepRock(createRock(), 1 / 60)).toBe(false);
  });
  it("the water comes over the stand and is gone again", () => {
    expect(waterAt(0)).toBe(0);
    expect(waterAt(FLOOD.rise + 0.3)).toBeGreaterThan(TOP - 0.02);
    expect(waterAt(FLOOD_S - 0.01)).toBeLessThan(0.03);
    expect(waterAt(FLOOD_S)).toBe(0);
  });
  it("floats, knocks, never sinks through its seat, and is back exactly where it was", () => {
    const r = createRock();
    for (let round = 0; round < 2; round++) {
      expect(flood(r)).toBe(true);
      expect(flood(r)).toBe(false);
      let [high, far, knocks] = [0, 0, 0];
      let last = { ...r };
      for (let t = 0; t < FLOOD_S + 0.1; t += 1 / 60) {
        stepRock(r, 1 / 60);
        high = Math.max(high, r.lift);
        far = Math.max(far, Math.abs(r.x));
        knocks = Math.max(knocks, r.knocks);
        expect(r.lift).toBeGreaterThanOrEqual(0);
        // No jump anywhere, the moment it is set down included.
        for (const k of ["lift", "x", "yaw", "roll"] as const) expect(Math.abs(r[k] - last[k])).toBeLessThan(0.05);
        last = { ...r };
      }
      expect(high).toBeGreaterThan(0.2);
      expect(far).toBeLessThan(0.1);
      expect(knocks).toBeGreaterThan(0);
      expect([r.t, r.water, r.lift, r.x, r.yaw, r.roll]).toEqual([-1, 0, 0, 0, 0, 0]);
    }
  });
  it("leaves a mud line that the rain takes away", () => {
    const r = createRock();
    flood(r);
    for (let t = 0; t < FLOOD_S + 0.1; t += 1 / 60) stepRock(r, 1 / 60);
    expect(r.mud).toBe(1);
    expect(r.tide).toBeGreaterThan(TOP - 0.03);
    expect(wash(r, MUD_S / 2)).toBe(true);
    expect(wash(r, MUD_S)).toBe(false);
  });
  it("params fall back to the defaults", () => {
    expect(parseScholarRockParams({ flood: "high" })).toEqual(SCHOLAR_ROCK_DEFAULTS);
  });
});
