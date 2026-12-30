import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { placeBlast } from "./layout";
import { BlastTime, FASTEST, REST } from "./time";

const scene = placeBlast({
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 120, width: 500, height: 175 }, texts: [],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 },
});
const make = () => new BlastTime(scene, createRng(5));
const run = (b: BlastTime, seconds: number, each?: () => void) => {
  let busy = true;
  for (let i = 0; i < seconds * 60; i++) {
    busy = b.step(1 / 60, 0);
    each?.();
  }
  return busy;
};
const drag = (b: BlastTime, from: number, to: number) => b.stroke({ from: { x: from, y: 200 }, to: { x: to, y: 200 }, speed: 300, way: 40 });

describe("rewind-blast", () => {
  it("stands in the air at rest", () => {
    const b = make();
    expect(b.shots[0].tau).toBe(REST);
    expect(b.step(1 / 60, 0)).toBe(false);
  });

  it("goes back into the ground and up again as another throw, then rests", () => {
    const b = make();
    const first = b.shots[0].throw;
    let least = 1;
    b.alone(1);
    expect(run(b, 6, () => { least = Math.min(least, b.shots[0].tau); })).toBe(false);
    expect(least).toBe(0);
    expect(b.shots[0].tau).toBe(REST);
    expect(b.shots[0].throw).not.toBe(first);
  });

  it("folds back exactly under the hand", () => {
    const b = make();
    const was = b.shots[0].throw;
    drag(b, 400, 520);
    run(b, 0.3);
    expect(b.shots[0].tau).toBeGreaterThan(REST);
    drag(b, 520, 400);
    run(b, 0.3);
    expect(b.shots[0].tau).toBeCloseTo(REST, 6);
    expect(b.shots[0].throw).toBe(was);
    drag(b, 1400, 0);
    run(b, 0.6);
    expect(b.shots[0].tau).toBe(0);
    drag(b, 400, 700);
    run(b, 0.3);
    expect(b.shots[0].throw).not.toBe(was);
  });

  it("does not flash when the hand shakes it", () => {
    const b = make();
    let [last, swing] = [b.shots[0].tau, 0];
    for (let i = 0; i < 20; i++) {
      drag(b, i % 2 ? 900 : 300, i % 2 ? 300 : 900);
      run(b, 0.1, () => {
        const { tau } = b.shots[0];
        expect(Math.abs(tau - last)).toBeLessThanOrEqual(FASTEST / 60 + 1e-9);
        last = tau;
        if (i > 4) swing = Math.max(swing, Math.abs(tau - REST));
      });
    }
    expect(swing).toBeLessThan(0.65);
  });

  it("throws the same second three times, each time further, then lets it rain and comes back", () => {
    const b = make();
    const tops: number[] = [];
    const throws = new Set<number>();
    let rained = 0;
    let [last, up] = [REST, false];
    b.click(3, 600);
    const still = run(b, 13, () => {
      const { tau, rain } = b.shots[0];
      if (rain > 0) rained++;
      if (up && tau < last) tops.push(last);
      up = tau > last || (up && tau === last);
      if (tau > 0.1 && tau > last && rained === 0) throws.add(b.shots[0].throw);
      last = tau;
    });
    expect(still).toBe(false);
    expect(throws.size).toBe(1);
    expect(tops[1]).toBeGreaterThan(tops[0] + 0.2);
    expect(rained).toBeGreaterThan(100);
    expect(b.shots[0]).toMatchObject({ tau: REST, rain: 0, near: 0, reach: scene.reach });
  });

  it("every click ends at rest, also in the middle of another", () => {
    const b = make();
    for (const go of [1, 2, 3, 1, 2] as const) {
      b.click(go, 200 * go);
      run(b, 0.9);
    }
    expect(run(b, 14)).toBe(false);
    expect(b.shots[0].tau).toBe(REST);
    expect(b.shots[1].tau).toBe(0);
  });
});
