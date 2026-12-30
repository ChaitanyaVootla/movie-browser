import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { stepBits, strew } from "./grass";
import { brush, createGrave, growGrass, gust, GUST_S, OVER, poseOf, RIGHT_S, stepGrass, stepGrave, STONES, TIP_S, touch, UP } from "./motion";
import { GRAVE_X_DEFAULTS, parseGraveXParams } from "./params";

describe("grave", () => {
  it("stands, is turned to an X, stays, and is put right", () => {
    const g = createGrave();
    expect(stepGrave(g, 1).moving).toBe(false);
    expect(poseOf(g)).toEqual({ x: 0, y: UP, roll: 0, over: 0 });
    let landed = 0;
    const go = (s: number) => {
      let last = poseOf(g);
      for (let t = 0; t < s + 0.05; t += 1 / 60) {
        if (stepGrave(g, 1 / 60).landed) landed++;
        const now = poseOf(g);
        // Unhurried and without a jump, also where one state hands over to the next.
        expect(Math.abs(now.y - last.y) + Math.abs(now.roll - last.roll)).toBeLessThan(0.06);
        last = now;
      }
    };
    expect(touch(g)).toBe(true);
    expect(touch(g)).toBe(false);
    go(TIP_S);
    expect(g.mode).toBe("x");
    expect(poseOf(g)).toEqual({ x: 0, y: OVER, roll: Math.PI / 4, over: 1 });
    go(30);
    expect(g.mode).toBe("x");
    expect(touch(g)).toBe(true);
    go(RIGHT_S);
    expect(g.mode).toBe("cross");
    expect(landed).toBe(2);
  });
  it("comes up out of the stones before it turns", () => {
    const g = createGrave();
    touch(g);
    stepGrave(g, 0.24 * TIP_S);
    expect(poseOf(g).y).toBeGreaterThan(UP + 0.08);
    expect(poseOf(g).roll).toBeLessThan(0.1);
  });
  it("the grass bends in the wind and comes to rest again", () => {
    const blades = growGrass(createRng(1), false);
    expect(stepGrass(blades, 1 / 60, () => 0)).toBe(false);
    for (let t = 0; t < 1.5; t += 1 / 30) stepGrass(blades, 1 / 30, (b) => gust(b.x, t));
    expect(blades.every((b) => b.bend > 0 && b.bend < 1.2)).toBe(true);
    let t = 0;
    while (stepGrass(blades, 1 / 30, () => 0) && t < 10) t += 1 / 30;
    expect(t).toBeLessThan(4);
    expect([gust(0, 0), gust(1, GUST_S + 0.6)]).toEqual([0, 0]);
  });
  it("a passing hand knocks only the blades it meets, and they swing back", () => {
    const blades = growGrass(createRng(3), true);
    for (let i = 0; i < 5; i++) brush(blades, -0.65, 0.8);
    for (let i = 0; i < 6; i++) stepGrass(blades, 1 / 60, () => 0);
    const most = (side: number) => Math.max(...blades.filter((b) => b.x * side > 0.2).map((b) => Math.abs(b.bend)));
    expect(most(-1)).toBeGreaterThan(0.3);
    expect(most(-1)).toBeLessThan(1.4);
    expect(most(1)).toBeLessThan(0.01);
  });
  it("needles hop, land, and stay round the heap", () => {
    const bits = strew(createRng(2));
    for (let t = 0; t < 1; t += 1 / 60) stepBits(bits, 1 / 60, () => 1);
    let t = 0;
    while (stepBits(bits, 1 / 60, () => 0) && t < 10) t += 1 / 60;
    expect(t).toBeLessThan(5);
    expect(bits.every((b) => b.y === 0 && Math.abs(b.x) <= 1.08)).toBe(true);
  });
  it("every stone is whole, and params fall back to the defaults", () => {
    expect(STONES.length % 4).toBe(0);
    expect(parseGraveXParams({ stay: "long" })).toEqual(GRAVE_X_DEFAULTS);
  });
});
