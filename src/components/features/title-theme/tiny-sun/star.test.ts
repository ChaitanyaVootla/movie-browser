import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Star } from "./star";

const make = () => new Star({ x: 300, y: 140 }, 80, { left: 60, top: 60, right: 600, bottom: 260 }, createRng(3), 2);
const run = (star: Star, seconds: number, to: { x: number; y: number } | null = null) => {
  let alive = true;
  for (let t = 0; t < seconds; t += 1 / 60) alive = star.step(1 / 60, to);
  return alive;
};

describe("Star", () => {
  it("hangs on the hand but never leaves its room, and goes home", () => {
    const star = make();
    run(star, 2, { x: 2000, y: 900 });
    expect(star.x).toBeLessThanOrEqual(600);
    expect(star.x).toBeGreaterThan(560);
    expect(star.y).toBeLessThanOrEqual(260);
    run(star, 12);
    expect(Math.hypot(star.x - 300, star.y - 140)).toBeLessThan(1);
  });

  it("comes to rest by itself and wakes again", () => {
    const star = make();
    expect(run(star, 14)).toBe(false);
    star.erupt(1, 0.9, 2);
    expect(run(star, 0.5)).toBe(true);
    expect(run(star, 16)).toBe(false);
  });
});
