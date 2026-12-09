import { describe, expect, it } from "vitest";
import {
  DEEP_TILT,
  MAX_TILT,
  W_SLOW,
  WOBBLE_TILT,
  axisOf,
  capTilt,
  createRng,
  createTop,
  flick,
  nudge,
  stepTop,
  tiltDeg,
  type TopMotion,
} from "./motion";

const DT = 1 / 60;

function run(top: TopMotion, seconds: number, rng: () => number, each?: (t: TopMotion) => void): void {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    stepTop(top, DT, rng);
    each?.(top);
  }
}

describe("the top's cycle", () => {
  it("is steady, wobbles to ~14 degrees, sometimes ~22, and never falls", () => {
    const rng = createRng(7);
    const top = createTop(rng, { firstSteady: 1 });
    const peaks: number[] = [];
    let cur = 0;
    let max = 0;
    let steadySeconds = 0;
    run(top, 180, rng, (t) => {
      const d = tiltDeg(t);
      max = Math.max(max, d);
      if (d < 1.5) steadySeconds += DT;
      if (t.phase === "peak" || t.phase === "build") cur = Math.max(cur, d);
      else if (cur > 0) {
        peaks.push(cur);
        cur = 0;
      }
    });
    expect(max).toBeLessThan((MAX_TILT * 180) / Math.PI);
    expect(max).toBeLessThan(27);
    // Most of the time it spins upright and almost still.
    expect(steadySeconds).toBeGreaterThan(80);
    expect(peaks.length).toBeGreaterThan(10);
    const normal = peaks.filter((p) => p < 18);
    const deep = peaks.filter((p) => p >= 20);
    expect(normal.length).toBeGreaterThan(deep.length);
    expect(Math.min(...normal)).toBeGreaterThan(12);
    expect(deep.length).toBeGreaterThan(1);
    expect(Math.max(...deep)).toBeGreaterThan((DEEP_TILT * 180) / Math.PI - 1);
  });

  it("takes the deep wobble every third or fourth time", () => {
    const rng = createRng(11);
    const top = createTop(rng, { firstSteady: 0.5 });
    const kinds: boolean[] = [];
    let last = top.phase;
    run(top, 400, rng, (t) => {
      if (t.phase === "build" && last !== "build") kinds.push(t.deep);
      last = t.phase;
    });
    const deepAt = kinds.map((k, i) => (k ? i : -1)).filter((i) => i >= 0);
    const gaps = deepAt.slice(1).map((v, i) => v - deepAt[i]);
    expect(gaps.length).toBeGreaterThan(3);
    for (const g of gaps) expect([3, 4]).toContain(g);
  });

  it("precesses at about 1.1 s a turn in a wobble", () => {
    const rng = createRng(3);
    const top = createTop(rng, { firstSteady: 0.1 });
    run(top, 0.2 + 2.4, rng); // into the peak
    expect(top.phase).toBe("peak");
    const a0 = top.prec;
    run(top, 0.5, rng);
    const rate = (top.prec - a0) / 0.5;
    expect(rate).toBeGreaterThan(W_SLOW * 0.85);
    expect(rate).toBeLessThan(W_SLOW * 1.15);
  });

  it("recovers to upright after a wobble", () => {
    const rng = createRng(5);
    const top = createTop(rng, { firstSteady: 0.1 });
    run(top, 0.1, rng);
    while (top.phase !== "recover") stepTop(top, DT, rng);
    expect(tiltDeg(top)).toBeGreaterThan(10);
    run(top, 1.7, rng);
    expect(top.phase).toBe("steady");
    expect(tiltDeg(top)).toBeLessThan(1.5);
  });

  it("is deterministic for a seed", () => {
    const a = createTop(createRng(9));
    const b = createTop(createRng(9));
    const ra = createRng(1);
    const rb = createRng(1);
    run(a, 20, ra);
    run(b, 20, rb);
    expect(a.tilt).toEqual(b.tilt);
  });
});

describe("the visitor", () => {
  it("a nudge leans it away from the pointer first, then it swings round", () => {
    const rng = createRng(2);
    const top = createTop(rng, { firstSteady: 30 });
    run(top, 1, rng);
    const before = { ...top.tilt };
    nudge(top, { re: 1, im: 0 }, 1); // pushed to the right
    run(top, 0.05, rng);
    expect(top.tilt.re - before.re).toBeGreaterThan(0.03);
    // It skates away too.
    expect(top.base.re).toBeGreaterThan(0);
    let max = 0;
    run(top, 1.5, rng, (t) => (max = Math.max(max, tiltDeg(t))));
    expect(max).toBeGreaterThan(4);
    expect(max).toBeLessThan(25);
    // And steadies again.
    run(top, 5, rng);
    expect(tiltDeg(top)).toBeLessThan(1.5);
    expect(Math.hypot(top.base.re, top.base.im)).toBeLessThan(0.05);
  });

  it("piles of nudges never knock it over", () => {
    const rng = createRng(4);
    const top = createTop(rng);
    let max = 0;
    for (let i = 0; i < 400; i++) {
      nudge(top, { re: Math.cos(i), im: Math.sin(i * 1.3) }, 1);
      run(top, 0.1, rng, (t) => (max = Math.max(max, tiltDeg(t))));
    }
    expect(max).toBeLessThanOrEqual((MAX_TILT * 180) / Math.PI + 1e-6);
  });

  it("a flick stands it perfectly upright, spins it faster and keeps it steady longer", () => {
    const rng = createRng(8);
    const top = createTop(rng, { firstSteady: 0.1 });
    while (top.phase !== "peak") stepTop(top, DT, rng);
    const rate = top.spinRate;
    flick(top, rng);
    run(top, 0.9, rng);
    expect(tiltDeg(top)).toBeLessThan(1.6);
    expect(top.spinRate).toBeGreaterThan(rate * 1.5);
    let wobbled = false;
    run(top, 9, rng, (t) => (wobbled ||= tiltDeg(t) > 4));
    expect(wobbled).toBe(false);
  });

  it("scrolling away makes the wobble grow, but it never falls", () => {
    const rng = createRng(6);
    const top = createTop(rng, { firstSteady: 60 });
    run(top, 1, rng);
    top.scroll = 0.5;
    run(top, 2, rng);
    const half = tiltDeg(top);
    top.scroll = 1;
    let max = 0;
    run(top, 4, rng, (t) => (max = Math.max(max, tiltDeg(t))));
    expect(half).toBeGreaterThan(8);
    expect(max).toBeGreaterThan(26);
    expect(max).toBeLessThanOrEqual((MAX_TILT * 180) / Math.PI);
    top.scroll = 0;
    run(top, 3, rng);
    expect(tiltDeg(top)).toBeLessThan(2);
  });
});

describe("helpers", () => {
  it("caps softly and monotonically", () => {
    expect(capTilt(0.1)).toBe(0.1);
    expect(capTilt(5)).toBeLessThanOrEqual(MAX_TILT);
    expect(capTilt(0.6)).toBeGreaterThan(capTilt(0.55));
  });

  it("gives a unit axis leaning the way the tilt points", () => {
    const [x, y, z] = axisOf({ re: WOBBLE_TILT, im: 0 });
    expect(Math.hypot(x, y, z)).toBeCloseTo(1);
    expect(x).toBeGreaterThan(0);
    expect(y).toBeCloseTo(0);
    expect(axisOf({ re: 0, im: 0 })).toEqual([0, 0, 1]);
  });
});
