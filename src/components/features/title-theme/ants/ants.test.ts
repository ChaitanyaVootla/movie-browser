import { describe, expect, it } from "vitest";
import { createColony, putDown, restLeft, scatter, shake, stepColony, type Colony } from "./motion";
import { footAt } from "./paint-ant";
import { ANTS_DEFAULTS, parseAntsParams } from "./params";
import { buildTrail, nearestOnTrail, rootShape, stanceAt, walkable } from "./trail";

const colony = () => createColony(28, 1, 4);
const run = (c: Colony, seconds: number, each?: () => void) => {
  let moving = true;
  for (let i = 0; i < seconds * 30; i++) {
    moving = stepColony(c, 1 / 30);
    each?.();
  }
  return moving;
};

describe("the road", () => {
  const tops = Float32Array.from({ length: 300 }, (_, i) => (i > 90 && i < 104 ? Infinity : i > 180 && i < 240 ? 60 : 4));
  it("steps across a narrow gap and goes down into a wide one", () => {
    const line = walkable(tops, 20, 100);
    expect(line[97]).toBeLessThan(8);
    expect(line[210]).toBeCloseTo(60, 0);
    expect(line[40]).toBeCloseTo(4, 4);
  });
  it("runs from the letters onto the root without a jump", () => {
    const root = rootShape(340, 50, 1, 300, 8);
    const t = buildTrail({ left: 40, top: 46, width: 300, height: 110 }, tops, root, 30);
    for (let i = 1; i <= t.length; i++) expect(Math.hypot(t.x[i] - t.x[i - 1], t.y[i] - t.y[i - 1])).toBeLessThan(1.6);
    expect(t.root).toBeGreaterThan(250);
    expect(t.y[t.length]).toBeLessThan(0);
    const flat = stanceAt(t, nearestOnTrail(t, { x: 90, y: 40 }).s, 30);
    expect(Math.abs(flat.angle)).toBeLessThan(0.05);
  });
  it("has a road without readable letters", () => {
    const t = buildTrail({ left: 40, top: 46, width: 300, height: 110 }, null, rootShape(340, 50, 1, 300, 8), 30);
    expect(t.length).toBeGreaterThan(300);
  });
});

describe("the colony", () => {
  it("walks in spells and rests between them", () => {
    const c = colony();
    let still = 0;
    run(c, 40, () => (still += c.ants.every((a) => a.v === 0) ? 1 : 0));
    expect(still).toBeGreaterThan(200);
    expect(still).toBeLessThan(1100);
    expect(restLeft(c)).toBeGreaterThan(0);
  });
  it("scatters from a hand, drops the cube, then picks it up again", () => {
    const c = colony();
    const cube = c.cubes[0];
    expect(scatter(c, cube.s, 2)).toBe(true);
    expect(cube.state).toBe("lie");
    run(c, 0.4);
    expect(c.ants.some((a) => Math.abs(a.v) > 2)).toBe(true);
    run(c, 6);
    expect(cube.state).toBe("carried");
    expect(c.ants.every((a) => a.state === "march" || a.state === "carry")).toBe(true);
  });
  it("comes for a new cube with three and carries it home", () => {
    const c = colony();
    expect(putDown(c, 9, 2)).toBe(true);
    expect(putDown(c, 9, 2)).toBe(false);
    const gift = c.cubes[1];
    let lifted = 0;
    let t = 0;
    run(c, 12, () => {
      t += 1 / 30;
      if (!lifted && gift.state === "carried") lifted = t;
    });
    expect(lifted).toBeGreaterThan(0.5);
    expect(lifted).toBeLessThan(3.5);
    expect(c.cubes).toHaveLength(1);
    expect(c.ants.filter((a) => a.cube)).toHaveLength(2);
  });
  it("the winged one flies off and comes back later; a shake stops the walkers", () => {
    const c = colony();
    const w = c.ants.find((a) => a.winged);
    if (!w) throw new Error("no winged ant");
    scatter(c, w.s, 1);
    expect(w.state).toBe("fly");
    run(c, 3);
    expect(w.state).toBe("away");
    run(c, 16);
    expect(w.state).toBe("march");
    while (!c.walking) stepColony(c, 1 / 30);
    run(c, 0.5);
    shake(c);
    run(c, 0.5);
    expect(c.ants.filter((a) => a.state === "march").every((a) => Math.abs(a.v) < 0.1)).toBe(true);
  });
  it("feet stand still on the ground while the body passes over them", () => {
    expect(footAt(0.1).lift).toBe(0);
    expect(footAt(0.1).dx - footAt(0.3).dx).toBeCloseTo(0.084, 5);
    expect(footAt(0.75).lift).toBeGreaterThan(0.05);
  });
});

it("params fall back to the defaults", () => {
  expect(parseAntsParams({ size: "x" })).toEqual(ANTS_DEFAULTS);
});
