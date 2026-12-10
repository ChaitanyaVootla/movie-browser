import { describe, expect, it } from "vitest";
import {
  NORTH,
  NORTH_KEEP_OUT,
  awayFromNorth,
  createNeedle,
  createRng,
  kick,
  nextHeading,
  planeAngle,
  restMs,
  screenDir,
  setGoal,
  stepNeedle,
  wrap,
  type Needle,
} from "./needle";

const traits = { zeta: 0.14, period: 1.05 };

/** Runs the needle at 60 fps until still (or a cap); returns the angle trace. */
function run(n: Needle, seconds = 8): number[] {
  const out: number[] = [];
  for (let i = 0; i < seconds * 60 && !n.still; i++) {
    stepNeedle(n, 1 / 60, traits);
    out.push(n.a);
  }
  return out;
}

/** Signed extremes of the error about `goal` (each swing's turning point). */
function swings(trace: number[], goal: number): number[] {
  const e = trace.map((a) => wrap(a - goal));
  const ext: number[] = [];
  for (let i = 1; i < e.length - 1; i++) {
    const d0 = e[i] - e[i - 1];
    const d1 = e[i + 1] - e[i];
    if (d0 * d1 < 0) ext.push(e[i]);
  }
  return ext;
}

describe("wrap", () => {
  it("keeps angles in (-pi, pi]", () => {
    expect(wrap(3 * Math.PI)).toBeCloseTo(-Math.PI);
    expect(wrap(-0.5)).toBeCloseTo(-0.5);
    expect(wrap(7)).toBeCloseTo(7 - 2 * Math.PI);
  });
});

describe("the needle's hunt", () => {
  it("overshoots and settles in a few decreasing swings, in about 3 s, then rests", () => {
    const n = createNeedle(0);
    setGoal(n, 1.6, 0.3);
    const trace = run(n);
    expect(n.still).toBe(true);
    const ext = swings(trace, 1.6);
    // It overshoots (first extreme past the goal), then 2+ smaller swings.
    expect(ext.length).toBeGreaterThanOrEqual(3);
    expect(ext[0]).toBeGreaterThan(0.25);
    for (let i = 1; i < ext.length; i++) expect(Math.abs(ext[i])).toBeLessThan(Math.abs(ext[i - 1]));
    // Settled within ~4.5 s and pointing where it was asked (within the pin's friction band).
    expect(trace.length / 60).toBeLessThan(4.5);
    expect(trace.length / 60).toBeGreaterThan(2);
    expect(Math.abs(wrap(n.a - 1.6))).toBeLessThan(0.03);
  });

  it("starts gently: the aim eases toward a new heading instead of stepping", () => {
    const n = createNeedle(0);
    setGoal(n, 1.5, 0.3);
    stepNeedle(n, 1 / 60, traits);
    expect(Math.abs(n.a)).toBeLessThan(0.01);
    expect(Math.abs(n.aim)).toBeLessThan(0.05);
  });

  it("takes the short way round", () => {
    const n = createNeedle(3);
    setGoal(n, -3, 0.3);
    const trace = run(n);
    const travelled = Math.max(...trace.map((a) => Math.abs(a - 3)));
    expect(travelled).toBeLessThan(1.4);
  });

  it("steadies (fewer swings) on a control", () => {
    const loose = createNeedle(0);
    const held = createNeedle(0);
    held.steady = 1;
    setGoal(loose, 1.2, 0.3);
    setGoal(held, 1.2, 0.3);
    const a = swings(run(loose), 1.2).length;
    const b = swings(run(held), 1.2).length;
    expect(b).toBeLessThan(a);
  });

  it("a knock swings it wide and it comes back", () => {
    const n = createNeedle(0.4);
    kick(n, 3);
    const trace = run(n);
    expect(Math.max(...trace) - 0.4).toBeGreaterThan(0.3);
    expect(n.still).toBe(true);
    expect(Math.abs(wrap(n.a - 0.4))).toBeLessThan(0.03);
  });
});

describe("headings", () => {
  it("never wanders to north", () => {
    const rng = createRng(9);
    let a = 0.3;
    for (let i = 0; i < 500; i++) {
      a = nextHeading(a, rng, i % 3 ? 0.1 : null);
      expect(Math.abs(wrap(a - NORTH))).toBeGreaterThanOrEqual(NORTH_KEEP_OUT - 1e-9);
    }
  });
  it("turns by a visible amount", () => {
    const rng = createRng(4);
    for (let i = 0; i < 100; i++) {
      const a = 0.8;
      const b = nextHeading(a, rng, null);
      expect(Math.abs(wrap(b - a))).toBeGreaterThan(0.3);
    }
  });
  it("awayFromNorth leaves other headings alone", () => {
    expect(awayFromNorth(0.2)).toBeCloseTo(0.2);
    expect(Math.abs(wrap(awayFromNorth(NORTH + 0.1) - NORTH))).toBeCloseTo(NORTH_KEEP_OUT);
  });
  it("rests 2 to 4 s", () => {
    const rng = createRng(1);
    for (let i = 0; i < 50; i++) {
      const r = restMs(rng);
      expect(r).toBeGreaterThanOrEqual(2000);
      expect(r).toBeLessThanOrEqual(4000);
    }
  });
});

describe("screen and plane angles", () => {
  it("round-trips a screen direction through the tilted dial", () => {
    const ct = Math.cos(0.5);
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-3, 2],
      [2, -5],
    ]) {
      const a = planeAngle(dx, dy, ct);
      const d = screenDir(a, ct);
      expect(Math.atan2(d.y, d.x)).toBeCloseTo(Math.atan2(dy, dx));
    }
  });
});
