import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { burst, LIES, scatter, stepFlakes } from "./flakes";
import { textWidth, writeLine } from "./letters";
import { batRadius, createBat, leanOn, lightOnBat, stepBat, swing } from "./motion";
import { HARLEY_BAT_DEFAULTS, parseHarleyBatParams } from "./params";

const HOME = -0.35;
const run = (b: ReturnType<typeof createBat>, seconds: number) => {
  let hits = 0;
  let last = 0;
  let top = -9;
  for (let t = 0; t < seconds; t += 1 / 60) {
    const s = stepBat(b, 1 / 60);
    if (s.hit) hits++;
    if (hits && b.phase === "leaning") top = Math.max(top, b.a);
    if (s.moving) last = t;
  }
  return { hits, last, top };
};

describe("the bat", () => {
  it("a click winds up, hits once, bounces short of upright and leans again", () => {
    const b = createBat(HOME);
    expect(swing(b)).toBe(true);
    expect(swing(b)).toBe(false);
    const { hits, last, top } = run(b, 14);
    expect(hits).toBe(1);
    expect(top).toBeGreaterThan(HOME + 0.08);
    expect(top).toBeLessThan(-0.02);
    expect(b.a).toBe(HOME);
    expect(b.roll).toEqual({ x: 0, v: 0 });
    expect(last).toBeLessThan(9);
  });
  it("sleeps while it only leans", () => {
    expect(stepBat(createBat(HOME), 1 / 60)).toEqual({ moving: false, hit: false, tap: 0 });
  });
  it("leans on the letter that is tall and far enough right, never through one", () => {
    const ink = { left: 100, top: 50, width: 200, height: 150 };
    // The last quarter of the wordmark is low; the tall letter ends at 3/4. One column = 2 px.
    const tops = Float32Array.from({ length: 100 }, (_, i) => (i < 75 ? 0 : 50));
    const { pivot, touch } = leanOn(ink, tops, 200, 220, 0.35);
    for (let i = 60; i < 100; i++) {
      const up = 200 - (ink.top + tops[i] * 2);
      const edge = pivot.x - up * Math.tan(0.35) - (batRadius(up / Math.cos(0.35) / 220) * 220) / Math.cos(0.35);
      expect(edge).toBeGreaterThanOrEqual(ink.left + (i + 1) * 2 - 0.01);
    }
    expect([250, 300]).toContain(touch.x);
    expect(pivot.y).toBe(200);
  });
  it("without readable letters it leans on the ink's corner", () => {
    expect(leanOn({ left: 0, top: 0, width: 100, height: 80 }, null, 80, 150, 0.3).touch).toEqual({ x: 100, y: 0 });
  });
  it("the light stays where it is while the bat turns under it", () => {
    const [x, y] = lightOnBat([1, 0, 0], Math.PI / 2);
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(1);
  });
});

describe("paint and ink", () => {
  it("flakes fall, lie on the floor and are gone; the old ones stay", () => {
    const rng = createRng(3);
    const flakes = [...scatter(rng, 0, 100, 200, 5), ...burst(rng, 0, 0, 100, 200, 30)];
    let t = 0;
    while (stepFlakes(flakes, 1 / 60, 200).busy && t < 20) t += 1 / 60;
    expect(flakes).toHaveLength(5);
    expect(t).toBeLessThan(LIES + 4);
  });
  it("writes each letter it is asked for", () => {
    expect(writeLine("BE NICE", createRng(1)).length).toBeGreaterThan(12);
    expect(textWidth("BE")).toBeGreaterThan(textWidth("B"));
  });
  it("params clamp and fall back", () => {
    expect(parseHarleyBatParams(undefined)).toEqual(HARLEY_BAT_DEFAULTS);
    expect(parseHarleyBatParams({ lean: 90 }).lean).toBe(35);
  });
});
