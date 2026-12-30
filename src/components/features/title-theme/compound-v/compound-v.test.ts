import { describe, expect, it } from "vitest";
import { beamAt, createVial, EYES, HOLD, knock, MAX_LEAN, RAKE, SHOT, stepVial, stir, type Vial } from "./motion";
import { COMPOUND_V_DEFAULTS, parseCompoundVParams } from "./params";
import { spit, stepSparks, type Spark } from "./sparks";

const run = (v: Vial, seconds: number, each?: (v: Vial) => void): boolean => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) {
    moving = stepVial(v, 1 / 60);
    each?.(v);
  }
  return moving;
};

describe("compound-v", () => {
  it("clamps its params", () => {
    expect(parseCompoundVParams(undefined)).toEqual(COMPOUND_V_DEFAULTS);
    expect(parseCompoundVParams({ size: 9, eyeX: -1 })).toMatchObject({ size: 1.5, eyeX: 0 });
  });

  it("leans towards the pointer, stays there asleep, and comes back level", () => {
    const v = createVial();
    Object.assign(v, { pull: 1, wake: 1 });
    expect(run(v, 9)).toBe(false);
    expect(v.lean.x).toBeCloseTo(0.34);
    expect(v.glow).toBe(1);
    Object.assign(v, { pull: 0, wake: 0 });
    expect(run(v, 9)).toBe(false);
    expect(v).toMatchObject({ glow: 0, lean: { x: 0, v: 0 } });
  });

  it("rattles on its foot without falling over or spilling, then stands still", () => {
    const v = createVial();
    let most = 0;
    let slop = 0;
    knock(v, 0.62);
    run(v, 1, () => {
      most = Math.max(most, Math.abs(v.tilt));
      slop = Math.max(slop, Math.abs(v.lean.x));
    });
    expect(most).toBeGreaterThan(0.03);
    expect(most).toBeLessThanOrEqual(0.16);
    expect(slop).toBeGreaterThan(0.15);
    expect(slop).toBeLessThanOrEqual(MAX_LEAN);
    expect(run(v, 10)).toBe(false);
    expect(v.tilt).toBe(0);
  });

  it("lets a few bubbles up and goes back to sleep", () => {
    const v = createVial();
    stir(v);
    expect(run(v, 1)).toBe(true);
    expect(run(v, 3)).toBe(false);
    expect(v.rise).toBe(0);
  });

  it("lights the eyes first, rakes in once, and is over by the end of the shot", () => {
    expect(beamAt(EYES * 0.6)).toMatchObject({ on: 0, along: 0 });
    expect(beamAt(EYES * 0.6).eyes).toBeGreaterThan(0.3);
    let last = 0;
    for (let t = 0; t <= SHOT; t += 0.02) {
      expect(beamAt(t).along).toBeGreaterThanOrEqual(last);
      last = beamAt(t).along;
    }
    expect(beamAt(EYES + RAKE + HOLD / 2)).toMatchObject({ on: 1, along: 1 });
    expect(beamAt(SHOT).on).toBe(0);
  });

  it("throws sparks that die", () => {
    const sparks: Spark[] = [];
    for (let i = 0; i < 200; i++) spit(sparks, 0, 0, () => 0.5, 100);
    expect(sparks.length).toBeLessThan(80);
    let t = 0;
    while (stepSparks(sparks, 1 / 60, 100, 0) && t < 5) t += 1 / 60;
    expect(t).toBeLessThan(1);
  });
});
