import { describe, expect, it } from "vitest";
import { createOrchard, DARK, drop, lightOf, MOUTH, nudge, R, rotate, stepOrchard, type Orchard } from "./motion";
import { ORANGES_DEFAULTS, parseOrangesParams } from "./params";

const run = (o: Orchard, seconds = 14): number => {
  let t = 0;
  while (t < seconds) {
    t += 1 / 60;
    if (!stepOrchard(o, 1 / 60)) break;
  }
  return t;
};

describe("oranges", () => {
  it("the first one rolls out of the bag and stops by the title", () => {
    const o = createOrchard(true);
    expect(o.oranges[0].x).toBeGreaterThan(0.3);
    expect(run(o)).toBeLessThan(6);
    expect(Math.abs(o.oranges[0].x)).toBeLessThan(0.06);
    expect(stepOrchard(o, 1 / 60)).toBe(false);
  });
  it("rolls without slipping: one circumference is one turn", () => {
    const m = rotate([1, 0, 0, 0, 1, 0, 0, 0, 1], 0, 0, 1, 2 * Math.PI);
    m.forEach((v, i) => expect(v).toBeCloseTo(i % 4 === 0 ? 1 : 0, 9));
  });
  it("the second falls, bounces dully and comes to rest outside the bag, not inside another", () => {
    const o = createOrchard(false);
    expect(drop(o)).toBe(true);
    expect(drop(o)).toBe(false);
    expect(run(o)).toBeLessThan(6);
    const b = o.oranges[1];
    expect(b.y).toBeCloseTo(b.r, 3);
    expect(b.x).toBeLessThan(MOUTH - 0.25);
    expect(b.x).toBeGreaterThan(-0.05);
    for (const a of o.oranges) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeGreaterThan(a.r + b.r - 0.02);
    expect(lightOf(o)).toBe(1);
  });
  it("the third takes the light, and in the dark all goes back", () => {
    const o = createOrchard(false);
    drop(o);
    run(o);
    drop(o);
    for (let i = 0; i < (DARK.down + 0.05) * 60; i++) stepOrchard(o, 1 / 60);
    expect(lightOf(o)).toBe(0);
    run(o);
    expect(lightOf(o)).toBe(1);
    expect(o.fallen).toBe(1);
    expect(o.oranges[2].held).toBe(true);
  });
  it("a passing pointer pushes only what it touches; the leafed one only rocks", () => {
    const o = createOrchard(false);
    expect(nudge(o, 0.6, 1.3, 4)).toBe(false);
    expect(nudge(o, 0, R, 3)).toBe(true);
    const leafed = o.oranges[3].x;
    nudge(o, leafed, R, 3);
    run(o);
    expect(o.oranges[0].x).toBeGreaterThan(0.05);
    expect(o.oranges[3].x).toBeCloseTo(leafed, 2);
  });
  it("params fall back to the defaults", () => {
    expect(parseOrangesParams({ size: "x" })).toEqual(ORANGES_DEFAULTS);
  });
});
