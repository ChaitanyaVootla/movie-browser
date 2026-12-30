import { describe, expect, it } from "vitest";
import { ACROSS, DOWN, Sail, type Rig } from "./sail";

const RIG: Rig = {
  k: 1, yard: { left: 0, right: 650, y: 16 }, top: [12, 600], foot: [8, 620], long: 300,
  cleats: [[0, 600, 20], [660, 600, 20]], hat: { x: 610, y: 20, rope: 22, r: 35 }, eye: [600, 230, 1500],
};
const run = (s: Sail, seconds: number) => {
  let most = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    s.step(1 / 60);
    for (const v of s.at) most = Math.max(most, Math.abs(v));
  }
  return most;
};

describe("the sail", () => {
  it("is moved by a blow, stays in one piece, and comes back to exactly the same rest", () => {
    const s = new Sail(RIG);
    const rest = Float32Array.from(s.at);
    for (let i = 0; i < 12; i++) s.blow(0.5, 0.6, 90, 1000);
    expect(run(s, 0.12)).toBeLessThan(1500);
    const n = (Math.round(DOWN * 0.6) * ACROSS + Math.round(ACROSS / 2)) * 3 + 2;
    expect(Math.abs(s.at[n] - rest[n])).toBeGreaterThan(12);
    expect(run(s, 9)).toBeLessThan(1500);
    expect(s.moving).toBe(false);
    s.at.forEach((v, i) => expect(Math.abs(v - rest[i])).toBeLessThan(0.01));
  });

  it("streams up over the yard when it is let go", () => {
    const s = new Sail(RIG);
    const foot = (DOWN - 1) * ACROSS + Math.round(ACROSS / 2);
    expect(s.at[foot * 3 + 1]).toBeGreaterThan(250);
    s.fly = 1;
    run(s, 0.5);
    expect(s.at[foot * 3 + 1]).toBeLessThan(0);
    expect(s.moving).toBe(true);
  });
});
