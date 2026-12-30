import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { Belt, turn, type Home } from "./belt";
import { ball, meshOf, rockOf } from "./rocks";

const HOMES: Home[] = [{ at: [300, 200, 0], r: 60 }, { at: [470, 210, 0], r: 40 }, { at: [600, 90, -80], r: 12 }];
const make = () => {
  const cuts: number[] = [];
  const knocks: number[] = [];
  const belt = new Belt(createRng(5), HOMES, [900, 100, -300], (_x, _y, hard) => knocks.push(hard), (s) => cuts.push(s.r));
  return { belt, cuts, knocks };
};
const run = (belt: Belt, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) if (!belt.step(1 / 60)) return i / 60;
  return Infinity;
};

describe("silent ring", () => {
  it("holds everything still before the ring runs", () => {
    const { belt } = make();
    belt.push(300, 200, 100, 0, 50);
    belt.blast([400, 200, 0], [[0.2, -0.9, 0.4]], 800, 1400, 0.5);
    const at = [...belt.stones[0].at];
    for (let i = 0; i < 20; i++) belt.step(1 / 60);
    expect(belt.stones[0].at).toEqual(at);
  });
  it("cuts every rock in two and puts new ones in their places", () => {
    const { belt, cuts } = make();
    belt.blast([400, 200, 0], [[0.2, -0.9, 0.4]], 800, 1400, 0.1);
    for (let i = 0; i < 60; i++) belt.step(1 / 60);
    expect(cuts).toHaveLength(3);
    expect(belt.stones).toHaveLength(6);
    const [a, b] = belt.stones;
    // The two halves keep opposite sides of one plane.
    expect(a.cuts[0].map((x, i) => x + b.cuts[0][i])).toEqual([0, 0, 0, 0]);
    expect(run(belt, 25)).toBeLessThan(18);
    expect(belt.stones).toHaveLength(3);
    for (const h of HOMES) expect(belt.stones.some((s) => Math.hypot(s.at[0] - h.at[0], s.at[1] - h.at[1]) < 2)).toBe(true);
  });
  it("cuts three times at most and never the small ones to dust", () => {
    const { belt } = make();
    belt.blast([400, 200, 0], [[0.1, -0.9, 0.4], [0.9, 0.2, 0.4], [-0.6, 0.6, 0.5]], 800, 1400, 0.1);
    for (let i = 0; i < 80; i++) belt.step(1 / 60);
    expect(Math.max(...belt.stones.map((s) => s.cuts.length))).toBe(3);
    expect(belt.stones.length).toBe(8 + 8 + 2);
  });
  it("knocks when two are pushed together and comes to rest within six seconds", () => {
    const { belt, knocks } = make();
    belt.nudge(0);
    expect(run(belt, 12)).toBeLessThan(6.5);
    expect(knocks.length).toBeGreaterThan(0);
  });
  it("keeps a rock in reach of its place however wildly it is shoved", () => {
    const { belt } = make();
    let most = 0;
    for (let i = 0; i < 120; i++) {
      if (i < 40) belt.push(belt.stones[0].at[0] - 10, 200, 900, 0, 150);
      belt.step(1 / 60);
      most = Math.max(most, belt.stones[0].at[0] - 300);
    }
    expect(most).toBeGreaterThan(60);
    expect(most).toBeLessThan(330);
  });
  it("makes closed meshes whose normals look outwards", () => {
    expect(ball(2).points).toHaveLength(162);
    const { corners } = meshOf(rockOf(1), 2);
    let out = 0;
    for (let i = 0; i < corners.length; i += 6) out += corners[i] * corners[i + 3] + corners[i + 1] * corners[i + 4] + corners[i + 2] * corners[i + 5] > 0 ? 1 : 0;
    expect(out).toBeGreaterThan(155);
    expect(turn([0, 0, 1, 0], [1, 0, 0])[0]).toBeCloseTo(-1);
  });
});
