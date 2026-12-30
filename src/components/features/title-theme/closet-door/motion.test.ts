import { describe, expect, it } from "vitest";
import { createDoor, knock, LEAVES, peepFor, RIDE, rideAt, stepDoor, WIDE } from "./motion";
import { CLOSET_DOOR_DEFAULTS, parseClosetDoorParams } from "./params";

describe("closet door", () => {
  it("lights its lamp, opens wide on a knock, slams once, rides off and hangs dark again", () => {
    const d = createDoor();
    expect(knock(d)).toBe(true);
    expect(knock(d)).toBe(false);
    let [widest, slams, brightest, furthest] = [0, 0, 0, 0];
    let moving = true;
    for (let i = 0; i < 60 * 14 && moving; i++) {
      const step = stepDoor(d, 1 / 60);
      moving = step.moving;
      if (step.beat === "slam") slams++;
      widest = Math.max(widest, d.open.x);
      brightest = Math.max(brightest, d.lamp);
      furthest = Math.max(furthest, rideAt(d.show).away);
      // It never rides with the door open.
      if (rideAt(d.show).away > 0) expect(d.open.x).toBeLessThan(0.05);
      expect(d.open.x).toBeGreaterThanOrEqual(0);
    }
    expect(widest).toBeGreaterThan(WIDE * 0.95);
    expect(slams).toBe(1);
    expect(brightest).toBeCloseTo(1);
    expect(furthest).toBe(1);
    expect(moving).toBe(false);
    expect(d.show).toBeNull();
    expect(d.lamp).toBe(0);
    expect(d.light).toBeLessThan(0.02);
  });
  it("is winched up before it leaves and until it is home, and never jumps", () => {
    let last = rideAt(LEAVES).away;
    for (let t = LEAVES; t < LEAVES + RIDE; t += 1 / 60) {
      const { away, up } = rideAt(t);
      expect(Math.abs(away - last)).toBeLessThan(0.05);
      if (away > 0.05) expect(up).toBeGreaterThan(0.9);
      last = away;
    }
    expect(rideAt(null)).toEqual({ away: 0, up: 0 });
  });
  it("is shy: a crack at a distance, shut when you are right there", () => {
    expect(peepFor(0)).toBe(0);
    expect(peepFor(0.5)).toBeGreaterThan(0.1);
    expect(peepFor(1)).toBe(0);
  });
  it("params fall back to the defaults", () => {
    expect(parseClosetDoorParams({ size: "x" })).toEqual(CLOSET_DOOR_DEFAULTS);
  });
});
