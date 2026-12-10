import { describe, expect, it } from "vitest";
import { foreAngle, spanAt } from "./draw";
import { flightAt, planFlight } from "./flight";
import { fallbackPerches, fleePerch, mothUnit, nearestPerch, perchesFromTops } from "./layout";
import { HAWKMOTH_DEFAULTS, parseHawkmothParams } from "./params";
import { stepWings } from "./run-hawkmoth";

describe("hawkmoth params", () => {
  it("defaults and clamps", () => {
    expect(parseHawkmothParams(undefined)).toEqual(HAWKMOTH_DEFAULTS);
    expect(parseHawkmothParams({ size: 0.1, perch: 7, restless: "2" })).toEqual({ size: 0.6, perch: 1, restless: 2 });
  });
});

describe("hawkmoth layout", () => {
  it("is big enough to read at 1x", () => {
    expect(mothUnit(540, false, 1)).toBeGreaterThanOrEqual(60);
    expect(mothUnit(420, true, 1)).toBeGreaterThanOrEqual(42);
  });

  it("rests on the high points of the letters, a body apart", () => {
    const tops = new Float32Array(500).fill(Infinity);
    for (let x = 0; x < 500; x++) if (x % 100 < 30) tops[x] = x % 200 < 100 ? 5 : 20;
    const p = perchesFromTops(tops, { left: 40, top: 250, width: 500, height: 70 }, 60);
    expect(p.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < p.length; i++) expect(p[i].x - p[i - 1].x).toBeGreaterThanOrEqual(60);
    expect(p[0].y).toBeCloseTo(255, 0);
  });

  it("falls back to the top of the logo's box", () => {
    const p = fallbackPerches({ left: 0, top: 100, width: 400, height: 50 }, 60);
    expect(p.length).toBeGreaterThanOrEqual(2);
    expect(p[0].y).toBe(101);
  });

  it("flees to a far letter, never the one it is on", () => {
    const perches = [0, 100, 200, 300, 400].map((x) => ({ x, y: 0 }));
    for (const pick of [0, 0.5, 0.99]) {
      const i = fleePerch(perches, 1, { x: 90, y: 10 }, pick);
      expect(i).not.toBe(1);
      expect(perches[i].x).toBeGreaterThanOrEqual(200);
    }
    expect(fleePerch([{ x: 0, y: 0 }], 0, { x: 0, y: 0 }, 0.5)).toBe(-1);
    expect(nearestPerch(perches, 290, 0, perches[3], 50)).toBe(2);
  });
});

describe("hawkmoth motion", () => {
  it("wings open and fold slowly; a scroll shuts them fast", () => {
    let o = 0;
    let t = 0;
    while (o < 0.6 && t < 20) {
      o = stepWings(o, 0.6, 1 / 60);
      t += 1 / 60;
    }
    expect(t).toBeGreaterThan(1.5);
    expect(stepWings(0.6, 0, 1 / 60, true)).toBeLessThan(stepWings(0.6, 0, 1 / 60));
    expect(stepWings(0.001, 0, 1, true)).toBe(0);
  });

  it("the forewings sweep back when folded and stand out when spread", () => {
    expect(foreAngle(0)).toBeGreaterThan(0.9);
    expect(Math.abs(foreAngle(1))).toBeLessThan(0.2);
    expect(spanAt(0)).toBe(1);
    expect(spanAt(1)).toBeLessThan(0.6);
  });

  it("a flight shivers first, rises off the letter, and lands on the other with wings wide", () => {
    const from = { x: 100, y: 300 };
    const to = { x: 400, y: 290 };
    const plan = planFlight(from, to, 60, 80, 1000, 0.5, 0.5);
    const shiver = flightAt(plan, 1300);
    expect(shiver.phase).toBe("shiver");
    expect(Math.abs(shiver.x - from.x)).toBeLessThan(2);
    expect(shiver.lift).toBe(0);
    let top = Infinity;
    let prev = flightAt(plan, 1000 + plan.shiverMs);
    for (let t = plan.shiverMs; t < plan.shiverMs + plan.airMs; t += 16) {
      const f = flightAt(plan, 1000 + t);
      top = Math.min(top, f.y);
      expect(f.y).toBeGreaterThanOrEqual(80 - 60 * 0.2);
      // No jumps: smooth from frame to frame.
      expect(Math.hypot(f.x - prev.x, f.y - prev.y)).toBeLessThan(14);
      prev = f;
    }
    expect(top).toBeLessThan(from.y - 60);
    const end = flightAt(plan, 1000 + plan.shiverMs + plan.airMs + 1);
    expect(end).toMatchObject({ x: 400, y: 290, phase: "done", lift: 0, blur: 0 });
    expect(end.open).toBeGreaterThan(0.8);
  });
});
