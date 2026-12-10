import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { bowlRadius, marblesScene } from "./layout";
import { MARBLES_DEFAULTS, parseMarblesParams } from "./params";
import { FLAT_WORLD, FOOT_Y, INNER_FLOOR, MARBLE_R, MOUTH_Y, countInside, createBowl, dropMarble, isInside, push, settledBowl, stepBowl, type World } from "./sim";

const run = (bowl: ReturnType<typeof createBowl>, world: World, seconds: number): number => {
  let t = 0;
  while (t < seconds && stepBowl(bowl, world, 1 / 60)) t += 1 / 60;
  return t;
};

describe("marbles params", () => {
  it("defaults, clamps, never throws", () => {
    expect(parseMarblesParams(undefined)).toEqual(MARBLES_DEFAULTS);
    expect(parseMarblesParams({ size: 9, start: "7.6", x: "nope" })).toMatchObject({ size: 1.5, start: 8, x: MARBLES_DEFAULTS.x });
  });
});

describe("marbles physics", () => {
  it("a dropped marble falls through the mouth and comes to rest on the bowl's floor", () => {
    const bowl = createBowl();
    dropMarble(bowl, 0, 0);
    const t = run(bowl, FLAT_WORLD, 8);
    expect(t).toBeLessThan(6);
    const m = bowl.marbles[0];
    expect(isInside(m)).toBe(true);
    expect(m.y + MARBLE_R).toBeGreaterThan(INNER_FLOOR - 0.03);
    expect(m.y + MARBLE_R).toBeLessThan(INNER_FLOOR + 0.02);
  });

  it("it clinks on the glass when it lands", () => {
    const bowl = createBowl();
    dropMarble(bowl, 0.2, 0);
    let loudest = 0;
    for (let i = 0; i < 120; i++) {
      stepBowl(bowl, FLAT_WORLD, 1 / 60);
      loudest = Math.max(loudest, bowl.clink);
    }
    expect(loudest).toBeGreaterThan(3);
  });

  it("a heap settles, inside the glass, no two marbles overlapping", () => {
    const bowl = settledBowl(14, FLAT_WORLD, createRng(5), 7);
    expect(bowl.marbles).toHaveLength(14);
    expect(countInside(bowl)).toBe(14);
    expect(run(bowl, FLAT_WORLD, 3)).toBeLessThan(1.5);
    for (const a of bowl.marbles) {
      expect(Math.hypot(a.x, a.y)).toBeLessThan(1 - MARBLE_R + 0.03);
      for (const b of bowl.marbles) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(2 * MARBLE_R * 0.9);
    }
  });

  it("a full bowl spills: marbles go over the lip, roll off the ground and are removed", () => {
    const rand = createRng(9);
    const world: World = { ground: (x) => (Math.abs(x) < 2.5 ? FOOT_Y : Infinity), floorY: 3 };
    const bowl = settledBowl(30, world, rand, 7);
    let most = 0;
    for (let i = 0; i < 40; i++) {
      dropMarble(bowl, rand() * 2 - 1, 0);
      for (let k = 0; k < 50; k++) stepBowl(bowl, world, 1 / 60);
      most = Math.max(most, countInside(bowl));
    }
    run(bowl, world, 30);
    // The bowl holds only so many; the rest left over the lip and fell off the end of the ground.
    expect(most).toBeLessThan(60);
    expect(countInside(bowl)).toBeGreaterThan(30);
    expect(bowl.marbles.length).toBeLessThan(70);
    expect(bowl.marbles.length - countInside(bowl)).toBeLessThan(8);
    for (const m of bowl.marbles) if (isInside(m)) expect(m.y).toBeGreaterThan(MOUTH_Y - MARBLE_R);
  });

  it("a push wakes the heap and it settles again", () => {
    const bowl = settledBowl(10, FLAT_WORLD, createRng(2), 7);
    expect(stepBowl(bowl, FLAT_WORLD, 1 / 60)).toBe(false);
    push(bowl, 0, 0.6, 1, 2, -4);
    expect(stepBowl(bowl, FLAT_WORLD, 1 / 60)).toBe(true);
    expect(run(bowl, FLAT_WORLD, 8)).toBeLessThan(5);
    expect(countInside(bowl)).toBe(10);
  });
});

describe("marbles layout", () => {
  const ledge = { ink: { left: 48, top: 322, width: 450, height: 38 }, tops: null, settled: true, width: 1425, height: 540, phone: false };
  it("is plainly visible and fits under the navbar", () => {
    expect(bowlRadius(540, false, 1, 1e6) * 2).toBeGreaterThanOrEqual(540 * 0.2);
    expect(bowlRadius(408, true, 1, 1e6) * 2).toBeGreaterThanOrEqual(64);
    expect(bowlRadius(540, false, 1, 90)).toBeLessThanOrEqual(41);
  });
  it("stands the bowl's foot on the ledge and gives the marbles ground only on the logo", () => {
    const { scene, world } = marblesScene(ledge, MARBLES_DEFAULTS);
    const level = 322 + 38 * MARBLES_DEFAULTS.drop;
    expect(scene.cy + FOOT_Y * scene.R).toBeCloseTo(level + 4, 0);
    expect(Math.abs(world.ground(0) - FOOT_Y)).toBeLessThan(0.08);
    expect(world.ground((40 - scene.cx) / scene.R)).toBe(Infinity);
    expect(scene.box.left).toBeLessThan(48);
    expect(scene.box.left + scene.box.width).toBeGreaterThan(498);
  });
});
