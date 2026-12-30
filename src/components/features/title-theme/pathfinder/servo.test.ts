import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { answer, axisBusy, createAxis, lookAt, stepAxis } from "./servo";

const YOU = { yaw: 0, tilt: 0 };
const YES = { yaw: -1, tilt: 0.4 };
const NO = { yaw: 1, tilt: 0.4 };

/** Runs a motor to its target; returns the time taken and how often it stopped on the way. */
function run(target: number, dt = 1 / 60): { s: number; stops: number; x: number } {
  const a = createAxis(0);
  const rng = createRng(5);
  let [s, stops] = [0, 0];
  while (axisBusy(a, target) && s < 10) {
    if (stepAxis(a, target, dt, rng)) stops++;
    s += dt;
  }
  return { s, stops, x: a.x };
}

describe("pathfinder servo", () => {
  it("takes a long way in several runs and arrives", () => {
    const r = run(1.6);
    expect(r.stops).toBeGreaterThan(2);
    expect(Math.abs(r.x - 1.6)).toBeLessThan(0.05);
    expect(r.s).toBeLessThan(3);
  });
  it("makes a short way in one run, and ignores a hair's breadth", () => {
    expect(run(0.2).stops).toBe(1);
    expect(run(0.03)).toEqual({ s: 0, stops: 0, x: 0 });
  });
  it("arrives on slow frames too", () => {
    expect(Math.abs(run(-1.1, 1 / 15).x + 1.1)).toBeLessThan(0.05);
  });
  it("looks toward the point, within what the yoke allows", () => {
    expect(lookAt(-100, 0, 100).yaw).toBeLessThan(-0.7);
    expect(lookAt(0, 9000, 100).tilt).toBeLessThanOrEqual(0.62);
    expect(lookAt(9000, 0, 100).yaw).toBeLessThanOrEqual(1.2);
  });
  it("answers at the right card and comes back to you", () => {
    expect(answer(0, YOU, YES, NO).some((b) => b.yaw === YES.yaw)).toBe(true);
    expect(answer(1, YOU, YES, NO).some((b) => b.yaw === NO.yaw)).toBe(true);
    for (const kind of [0, 1, 2]) expect(answer(kind, YOU, YES, NO).at(-1)).toMatchObject(YOU);
  });
});
