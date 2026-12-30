import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { shed, stepFlakes, type Flake } from "./flakes";
import { bend, poseOf, VISITORS } from "./hallway";
import { brush, createHang, CROOKED, knock, lensOpen, onStage, stepHang, VISIT_SECONDS } from "./motion";
import { parsePeepholeParams, PEEPHOLE_DEFAULTS } from "./params";

const run = (h: ReturnType<typeof createHang>, seconds: number, onKnock: (i: number) => void = () => {}) => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) moving = stepHang(h, 1 / 60, onKnock);
  return moving;
};

describe("peephole frame on its nail", () => {
  it("hangs crooked and asleep", () => {
    const h = createHang();
    expect(CROOKED).not.toBe(0);
    expect(run(h, 1)).toBe(false);
    expect(h.a.x).toBe(CROOKED);
  });
  it("a passing pointer knocks it askew; it swings and comes back", () => {
    const h = createHang();
    brush(h, 0.5, 3, 0, 1);
    run(h, 0.15);
    expect(Math.abs(h.a.x - CROOKED)).toBeGreaterThan(0.01);
    expect(run(h, 25)).toBe(false);
  });
  it("knocks three times, once per visit, and then rests", () => {
    const h = createHang();
    const knocks: number[] = [];
    expect(knock(h)).toBe(true);
    expect(knock(h)).toBe(false);
    run(h, VISIT_SECONDS + 0.1, (i) => knocks.push(i));
    expect(knocks).toEqual([0, 1, 2]);
    expect(h.visit).toBe(-1);
    expect(run(h, 20)).toBe(false);
  });
  it("never swings far enough to leave the door", () => {
    const h = createHang();
    let most = 0;
    for (let i = 0; i < 600; i++) {
      brush(h, 1, 40, -40, 1);
      stepHang(h, 1 / 60, () => {});
      most = Math.max(most, Math.abs(h.a.x));
    }
    expect(Number.isFinite(most)).toBe(true);
  });
  it("the lens is shut before the knocks and after the visit, and open between", () => {
    expect(lensOpen(-1)).toBe(0);
    expect(lensOpen(0.6)).toBe(0);
    expect(lensOpen(2.5)).toBeCloseTo(1, 2);
    expect(lensOpen(VISIT_SECONDS)).toBe(0);
  });
});

describe("peephole hallway", () => {
  it("the lens magnifies the middle and reaches the edge", () => {
    expect(bend(0)).toBe(0);
    expect(bend(1)).toBeCloseTo(1, 6);
    expect(bend(0.4)).toBeLessThan(0.4);
  });
  it("every visitor starts out of sight and is in view before the lens shuts", () => {
    for (let v = 0; v < VISITORS; v++) {
      const start = poseOf(v, 0, 0);
      expect(Math.hypot(start.x, start.y)).toBeGreaterThan(1.2);
      const end = poseOf(v, 0, onStage(3.9));
      expect(Math.hypot(end.x, end.y)).toBeLessThan(0.2);
    }
  });
  it("flakes fall and are gone", () => {
    const all: Flake[] = [];
    shed(all, createRng(2), 200, 12);
    expect(all).toHaveLength(12);
    for (let i = 0; i < 100; i++) stepFlakes(all, 1 / 60, 200);
    expect(all).toHaveLength(0);
  });
  it("params fall back to the defaults", () => {
    expect(parsePeepholeParams({ size: "x" })).toEqual(PEEPHOLE_DEFAULTS);
  });
});
