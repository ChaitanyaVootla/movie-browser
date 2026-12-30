import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { createIsland, jolt, leanTo, lurch, RISE, shedRate, SHUDDER, stepIsland, tremble } from "./motion";
import { parseSokoviaParams, SOKOVIA_DEFAULTS } from "./params";
import { puffOf, rootDepth, shedRock, stepRubble } from "./rubble";

const run = (s: ReturnType<typeof createIsland>, seconds: number, lean = null as ReturnType<typeof leanTo> | null) => {
  let moving = true;
  let top = 0;
  for (let i = 0; i < seconds * 60; i++) {
    moving = stepIsland(s, 1 / 60, lean);
    top = Math.max(top, s.lift);
  }
  return { moving, top };
};

describe("the torn city", () => {
  it("lurches up after the shudder, then sinks back and rests", () => {
    const s = createIsland();
    expect(lurch(s, 1)).toBe(true);
    expect(lurch(s, 1)).toBe(false);
    expect(run(s, SHUDDER * 0.9).top).toBeLessThan(0.01);
    const up = run(s, RISE);
    expect(up.top).toBeGreaterThan(0.1);
    expect(up.top).toBeLessThan(0.25);
    expect(run(s, 8).moving).toBe(false);
    expect(Math.abs(s.lift) + Math.abs(s.roll)).toBeLessThan(0.01);
  });
  it("dips its near edge towards a pointer and levels out after it", () => {
    const s = createIsland();
    run(s, 4, leanTo(1, 0));
    expect(s.roll).toBeLessThan(-0.06);
    expect(run(s, 8).moving).toBe(false);
    expect(Math.abs(s.roll)).toBeLessThan(0.01);
  });
  it("a scroll only nudges it", () => {
    const s = createIsland();
    jolt(s, 4000);
    expect(run(s, 1).top).toBeLessThan(0.12);
  });
  it("sheds and trembles only during a lurch", () => {
    expect(shedRate(-1) + shedRate(0) + shedRate(5)).toBe(0);
    expect(shedRate(0.6)).toBeGreaterThan(shedRate(2));
    expect(tremble(-1) + tremble(3)).toBe(0);
  });
  it("what falls is gone below the floor, and dust thins out", () => {
    const rng = createRng(4);
    const rocks = Array.from({ length: 10 }, () => shedRock(rng, { x: 0, y: 0 }, 200));
    const puffs = [puffOf(rng, { x: 0, y: 0 }, 200, 1)];
    for (let i = 0; i < 60 * 6; i++) stepRubble(rocks, puffs, 1 / 60, 200, 260);
    expect(rocks).toHaveLength(0);
    expect(puffs).toHaveLength(0);
    expect(rootDepth(0)).toBe(1);
    expect(rootDepth(1)).toBe(0);
  });
  it("params fall back to the defaults", () => {
    expect(parseSokoviaParams({ size: "big" })).toEqual(SOKOVIA_DEFAULTS);
  });
});
