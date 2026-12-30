import { describe, expect, it } from "vitest";
import { createCoin, flip, FLIGHT, HALF, LANDS, lean, leanAt, poseOf, runs, stepCoin, type Coin } from "./motion";
import { GOLD_COIN_DEFAULTS, parseGoldCoinParams } from "./params";

const half = () => 0.5;
const run = (c: Coin, seconds: number, each?: () => void) => {
  let t = 0;
  while (t < seconds) {
    t += 1 / 60;
    const moving = stepCoin(c, 1 / 60, 2.5, half);
    each?.();
    if (!moving) break;
  }
  return t;
};

describe("gold coin", () => {
  it("lies flat and still until it is touched", () => {
    const c = createCoin();
    expect(stepCoin(c, 1 / 60, 2.5, half)).toBe(false);
    expect(poseOf(c).y).toBeCloseTo(HALF);
  });
  it("thrown, it comes down with the other face up and the picture upright", () => {
    const c = createCoin();
    for (const face of [1, 0]) {
      expect(flip(c)).toBe(true);
      expect(flip(c)).toBe(false);
      run(c, 12);
      expect([c.mode, c.face, c.lean, c.hop]).toEqual(["rest", face, 0, 0]);
      expect(Math.abs(Math.sin(c.yaw / 2))).toBeLessThan(0.02);
      const { m } = poseOf(c);
      expect(m[4]).toBeCloseTo(face ? -1 : 1);
    }
  });
  it("runs round faster the lower it lies, and never through the stone", () => {
    expect(runs(0.05)).toBeGreaterThan(2 * runs(0.6));
    expect(leanAt(LANDS, 1, 2.5)).toBeGreaterThan(leanAt(LANDS, 2, 2.5));
    const c = createCoin();
    flip(c);
    run(c, 12, () => {
      const { m, y } = poseOf(c);
      // The lowest point of a tilted disk.
      expect(y - Math.hypot(m[3], m[5]) - HALF * Math.abs(m[4])).toBeGreaterThan(-1e-6);
    });
  });
  it("the landing does not jump", () => {
    const c = createCoin();
    flip(c);
    let before = poseOf(c).m;
    for (let i = 0; i < (FLIGHT + 0.1) * 240; i++) {
      stepCoin(c, 1 / 240 + 1e-9, 2.5, half);
      const now = poseOf(c).m;
      expect(Math.max(...now.map((v, k) => Math.abs(v - before[k])))).toBeLessThan(0.08);
      before = now;
    }
  });
  it("gives under the pointer and rattles flat when it leaves", () => {
    const c = createCoin();
    expect(lean(c, 0, 0)).toBe(false);
    expect(lean(c, 0.15, 0)).toBe(true);
    expect(run(c, 3)).toBeLessThan(2);
    expect(c.lean).toBeCloseTo(0.15, 2);
    lean(c, 0, 0);
    run(c, 3);
    expect([c.mode, c.lean]).toEqual(["rest", 0]);
  });
  it("params fall back to the defaults", () => {
    expect(parseGoldCoinParams({ settle: "long" })).toEqual(GOLD_COIN_DEFAULTS);
  });
});
