import { describe, expect, it } from "vitest";
import {
  CHOOSE,
  choose,
  createFlame,
  draughtAt,
  flamePose,
  reachAt,
  redAt,
  stepFlame,
  type FlameInput,
} from "./flame";

const still: FlameInput = { draught: 0, reachNear: 0, scroll: 0, scrollV: 0 };
const run = (seed: number, seconds: number, input: FlameInput = still) => {
  const s = createFlame(seed);
  const heights: number[] = [];
  const leans: number[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    stepFlame(s, 1 / 60, input);
    heights.push(s.height);
    leans.push(s.lean);
  }
  return { s, heights, leans };
};

describe("flame", () => {
  it("breathes between 14/16 and 18/16 of its height, smoothly", () => {
    const { heights } = run(3, 60);
    const settled = heights.slice(180);
    expect(Math.min(...settled)).toBeGreaterThan(0.8);
    expect(Math.max(...settled)).toBeLessThan(1.2);
    expect(Math.max(...settled) - Math.min(...settled)).toBeGreaterThan(0.08);
    // No snaps: the height never moves more than ~1% of itself in a frame.
    for (let i = 1; i < heights.length; i++) expect(Math.abs(heights[i] - heights[i - 1])).toBeLessThan(0.012);
  });

  it("has calm stretches with a low, steady flame", () => {
    const { s } = run(5, 40);
    expect(s.nextCalm).toBeGreaterThan(s.calmUntil);
    expect(s.calmUntil).toBeGreaterThan(0);
  });

  it("leans away with a draught to the right and recovers", () => {
    const { s, leans } = run(7, 3, { ...still, draught: 600 });
    expect(s.lean).toBeGreaterThan(0.3);
    expect(Math.max(...leans)).toBeLessThan(0.7);
    for (let i = 0; i < 240; i++) stepFlame(s, 1 / 60, still);
    expect(Math.abs(s.lean)).toBeLessThan(0.15);
  });

  it("reaches up toward a pointer held above", () => {
    const a = run(9, 4);
    const b = run(9, 4, { ...still, reachNear: 1 });
    expect(b.s.height).toBeGreaterThan(a.s.height * 1.15);
  });

  it("burns lower and bends back as the hero scrolls away", () => {
    const { s } = run(11, 4, { ...still, scroll: 1 });
    expect(s.height).toBeLessThan(0.65);
    expect(s.lean).toBeLessThan(-0.15);
  });

  it("chooses: red in 0.4 s, throws one scrap, back to blue, at most once per cooldown", () => {
    const s = createFlame(1);
    for (let i = 0; i < 60; i++) stepFlame(s, 1 / 60, still);
    expect(choose(s, 6)).toBe(true);
    expect(choose(s, 6)).toBe(false);
    let throws = 0;
    let throwAt = 0;
    const reds: number[] = [];
    for (let i = 0; i < 240; i++) {
      if (stepFlame(s, 1 / 60, still)) {
        throws++;
        throwAt = s.time - s.chooseAt;
      }
      reds.push(flamePose(s).red);
    }
    expect(throws).toBe(1);
    expect(throwAt).toBeCloseTo(CHOOSE.throwAt, 1);
    expect(Math.max(...reds)).toBeCloseTo(1, 2);
    expect(reds[reds.length - 1]).toBe(0);
    // A smooth colour change: no jump bigger than 7% a frame.
    for (let i = 1; i < reds.length; i++) expect(Math.abs(reds[i] - reds[i - 1])).toBeLessThan(0.07);
    for (let i = 0; i < 6 * 60; i++) stepFlame(s, 1 / 60, still);
    expect(choose(s, 6)).toBe(true);
  });

  it("is fully red 0.4 s in and blue again after the hold", () => {
    expect(redAt(-1)).toBe(0);
    expect(redAt(0.4)).toBe(1);
    expect(redAt(CHOOSE.holdUntil + CHOOSE.blueOver)).toBe(0);
  });
});

describe("pointer air", () => {
  it("pushes the flame along the pointer's motion and away from it", () => {
    expect(draughtAt({ x: 100, y: 100, vx: 400, vy: 0 }, 160, 100, 80)).toBeGreaterThan(0);
    expect(draughtAt({ x: 220, y: 100, vx: -400, vy: 0 }, 160, 100, 80)).toBeLessThan(0);
    expect(draughtAt({ x: 2000, y: 100, vx: 400, vy: 0 }, 160, 100, 80)).toBeCloseTo(0, 3);
    expect(draughtAt(null, 0, 0, 80)).toBe(0);
  });

  it("reach is high only for a slow pointer just above the tip", () => {
    expect(reachAt({ x: 160, y: 40, vx: 0, vy: 0 }, 160, 80, 80)).toBeGreaterThan(0.8);
    expect(reachAt({ x: 160, y: 200, vx: 0, vy: 0 }, 160, 80, 80)).toBe(0);
    expect(reachAt({ x: 160, y: 40, vx: 1200, vy: 0 }, 160, 80, 80)).toBe(0);
  });
});
