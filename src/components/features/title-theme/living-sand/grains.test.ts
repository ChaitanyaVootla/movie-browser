import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { Grains, HOME, NONE, STORM } from "./grains";

const make = () =>
  new Grains({ left: 40, top: 100, width: 120, height: 30, cell: 3, inside: (x, y) => x > 42 && x < 158 && y > 101 && y < 129 }, { width: 400, height: 240, crest: () => 130 }, createRng(5));
const run = (g: Grains, most = 1200) => {
  let steps = 0;
  while (g.step(1 / 60) && steps < most) steps++;
  return steps / 60;
};
const whole = (g: Grains) => g.look().every((m) => m === 255) && g.state.slice(0, g.own).every((s) => s === HOME);

describe("living sand", () => {
  it("falls apart where it is swept and builds itself again, every grain", () => {
    const g = make();
    expect(whole(g)).toBe(true);
    g.release((x) => (x < 100 ? 0 : -1), () => [200, -40]);
    for (let i = 0; i < 20; i++) g.step(1 / 60);
    expect(Math.min(...g.look())).toBe(0);
    expect(Math.max(...g.pile)).toBeGreaterThan(0);
    expect(run(g)).toBeLessThan(12);
    expect(whole(g)).toBe(true);
    expect(Math.max(...g.pile.map(Math.abs))).toBe(0);
  });

  it("turns as a storm and comes to rest again, also when it starts in the middle of a fall", () => {
    const g = make();
    g.release(() => 0);
    for (let i = 0; i < 30; i++) g.step(1 / 60);
    g.throw(200, 200, 100, 10, 300, -1.5, 1);
    g.storm({ x: 100, low: 130, tall: 100, wide: 80, sway: 20 }, () => 0, () => 1.5, 500);
    for (let i = 0; i < 40; i++) g.step(1 / 60);
    expect(g.state.filter((s) => s === STORM).length).toBeGreaterThan(g.own);
    expect(run(g)).toBeLessThan(14);
    expect(whole(g)).toBe(true);
    expect(g.state.slice(g.own).every((s) => s === NONE)).toBe(true);
  });
});
