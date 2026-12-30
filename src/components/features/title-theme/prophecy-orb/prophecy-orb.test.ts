import { describe, expect, it } from "vitest";
import { createGather, gatherVector, pull, stepGather, vision, VISION } from "./motion";
import { parseProphecyParams, PROPHECY_DEFAULTS } from "./params";
import { ballOnScreen } from "./space";

describe("prophecy", () => {
  it("wakes, almost finds a face, cracks in two jumps, dims, and is itself again", () => {
    const rest = vision(-1);
    expect(vision(0)).toMatchObject({ shape: 0, crack: 0 });
    expect(vision(1.8).shape).toBeGreaterThan(0.95);
    expect(vision(1.8).crack).toBe(0);
    expect(vision(2.15).crack).toBeCloseTo(0.52, 2);
    expect(vision(2.6).crack).toBe(1);
    expect(vision(3.4).light).toBeLessThan(0.4);
    expect(vision(3.4).shape).toBe(0);
    const end = vision(VISION - 0.01);
    expect(end.light).toBeCloseTo(rest.light, 1);
    expect(end.crack).toBe(0);
    expect(vision(VISION)).toEqual(rest);
  });
  it("the mist pours to the glass by the pointer and lets go again", () => {
    const g = createGather();
    const to = pull(3, 0.2);
    expect(to.k).toBe(0);
    const near = pull(1.1, 0);
    expect(near.k).toBeGreaterThan(0.9);
    expect(near.x).toBeLessThanOrEqual(0.92);
    let moving = true;
    for (let i = 0; i < 400 && moving; i++) moving = stepGather(g, near, 1 / 60);
    expect(moving).toBe(false);
    expect(Math.hypot(...gatherVector(g))).toBeCloseTo(near.k, 1);
    for (let i = 0; i < 400; i++) stepGather(g, to, 1 / 60);
    expect(Math.hypot(...gatherVector(g))).toBeLessThan(0.02);
  });
  it("the ball stays inside the body on screen", () => {
    const b = ballOnScreen();
    expect(b.y + b.r).toBeLessThan(1.06);
    expect(b.y - b.r).toBeGreaterThan(-0.6);
  });
  it("params fall back to the defaults", () => {
    expect(parseProphecyParams({ size: "x" })).toEqual(PROPHECY_DEFAULTS);
  });
});
