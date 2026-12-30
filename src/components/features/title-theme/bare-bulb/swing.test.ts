import { describe, expect, it } from "vitest";
import { Pendulum } from "./swing";

const run = (p: Pendulum, seconds: number, each?: (t: number) => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    p.step(1 / 60);
    each?.(i / 60);
  }
};

describe("Pendulum", () => {
  it("swings to both sides after a knock, never further than it may, and comes to rest", () => {
    const p = new Pendulum(0.46);
    p.push(3, 0.2);
    let [least, most] = [0, 0];
    run(p, 4, () => ([least, most] = [Math.min(least, p.x), Math.max(most, p.x)]));
    expect(most).toBeGreaterThan(0.25);
    expect(most).toBeLessThanOrEqual(0.46);
    expect(least).toBeLessThan(-0.15);
    run(p, 12);
    expect(p.resting).toBe(true);
  });

  it("stays where the hand holds it and swings back when it is let go", () => {
    const p = new Pendulum(0.46);
    run(p, 0.8, () => p.hold(0.3));
    expect(p.x).toBeCloseTo(0.3, 1);
    let least = 1;
    run(p, 1.6, () => (least = Math.min(least, p.x)));
    expect(least).toBeLessThan(-0.1);
  });
});
