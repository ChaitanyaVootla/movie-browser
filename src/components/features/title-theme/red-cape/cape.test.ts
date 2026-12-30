import { describe, expect, it } from "vitest";
import { ACROSS, ALONG, along, Cape, KNOTS, type Pose, type Spot } from "./cape";

const line = (y: number): Spot[] => Array.from({ length: KNOTS }, (_, i) => [700 - i * 100, y] as const);
const rest: Pose = { top: line(0), low: line(400) };
const run = (cape: Cape, seconds: number) => {
  let moving = true;
  for (let t = 0; t < seconds && moving; t += 1 / 60) moving = cape.step(1 / 60);
  return moving;
};

describe("red cape", () => {
  it("reads an edge through its knots", () => {
    const flat = rest.top.flat();
    expect(along(flat, 0)).toEqual([700, 0]);
    expect(along(flat, 1)[0]).toBeCloseTo(0);
    expect(along(flat, 3 / (KNOTS - 1))[0]).toBeCloseTo(400);
  });

  it("comes to rest exactly where it began, however hard it was hit", () => {
    const cape = new Cape(rest, 700);
    for (let i = 0; i < 90; i++) {
      cape.blow(0.5, 0.5, 80, 5000);
      cape.shove(200, 200, 300, 4000, -4000);
      cape.step(1 / 60);
    }
    expect(cape.wave.every((h) => Math.abs(h) <= 120)).toBe(true);
    expect(run(cape, 14)).toBe(false);
    expect([...cape.top]).toEqual(rest.top.flat());
    expect(cape.wave.every((h) => h === 0)).toBe(true);
  });

  it("holds at the shoulders and lets the free end fly", () => {
    const cape = new Cape(rest, 700);
    cape.shove(0, 200, 5000, 0, -900);
    for (let i = 0; i < 10; i++) cape.step(1 / 60);
    expect(cape.top[1]).toBe(0);
    expect(cape.top[(KNOTS - 1) * 2 + 1]).toBeLessThan(-20);
  });

  it("never lifts the hem over a face behind it when it has little slack", () => {
    const cape = new Cape(rest, 700, 14);
    let highest = 400;
    for (let i = 0; i < 60; i++) {
      cape.shove(100, 300, 900, 0, -4000);
      cape.step(1 / 60);
      for (let k = 3; k < KNOTS; k++) highest = Math.min(highest, cape.low[k * 2 + 1]);
    }
    expect(highest).toBeCloseTo(386, 3);
    expect(cape.top[(KNOTS - 1) * 2 + 1]).toBeLessThan(-20);
  });

  it("carries a wave to the free end", () => {
    const cape = new Cape(rest, 700);
    cape.blow(0.3, 0.5, 60, 900);
    const middle = () => {
      let [sum, all] = [0, 0];
      cape.wave.forEach((h, n) => {
        sum += Math.abs(h) * (n % ALONG);
        all += Math.abs(h);
      });
      return sum / all / (ALONG - 1);
    };
    cape.wind = 1;
    cape.blowing = 1;
    cape.step(1 / 60);
    const before = middle();
    for (let i = 0; i < 40; i++) cape.step(1 / 60);
    expect(middle()).toBeGreaterThan(before + 0.05);
    expect(cape.wave).toHaveLength(ALONG * ACROSS);
  });

  it("knows which cloth is under the hand", () => {
    const cape = new Cape(rest, 700);
    const { u, v, off } = cape.under(350, 200);
    expect(u).toBeCloseTo(0.5, 1);
    expect(v).toBeCloseTo(0.5, 1);
    expect(off).toBeLessThan(20);
  });
});
