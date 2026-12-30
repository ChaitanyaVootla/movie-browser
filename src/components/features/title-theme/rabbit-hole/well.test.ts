import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { quatTurn } from "./shapes";
import { facing, Fall, furnish, GONE, PERIOD } from "./well";

const run = (f: Fall, seconds: number) => {
  let moves = true;
  for (let i = 0; i < seconds * 30 && moves; i++) moves = f.step(1 / 30);
  return moves;
};
const well = () => {
  const f = new Fall(createRng(3));
  f.stay("teapot", [0.7, -0.2, 0.93], 0.34, facing([-0.3, -0.8, -0.5], 0.1));
  return f;
};

describe("rabbit hole", () => {
  it("shows a thing's upper side where it is told to", () => {
    const up = quatTurn(facing([0.3, -0.4, -0.86], 1.3), [0, 1, 0]);
    expect(up[0]).toBeCloseTo(0.3, 1);
    expect(up[2]).toBeCloseTo(-0.86, 1);
  });
  it("comes to rest with everything back in its place after a wild fall", () => {
    const f = well();
    f.speed = 5.5;
    f.spin = 1.6;
    f.things[0].v = [-2, 1, 2];
    f.things[0].w = [4, 3, -5];
    expect(run(f, 16)).toBe(false);
    expect(f.things[0].at[0]).toBeCloseTo(0.7, 1);
    expect(f.deep).toBeGreaterThan(3);
  });
  it("loses what is dropped in the deep", () => {
    const f = well();
    for (let i = 0; i < 80; i++) f.drop([0.2, 0.1, 0.72], [0, 0, 0.5]);
    expect(f.things.length).toBeLessThanOrEqual(60);
    expect(f.things.some((t) => t.home)).toBe(true);
    run(f, 14);
    expect(f.things).toHaveLength(1);
  });
  it("lets things fall up and brings them home from below", () => {
    const f = well();
    f.down = -1;
    for (let i = 0; i < 90; i++) f.step(1 / 30);
    expect(f.things[0].at[2]).toBeGreaterThan(GONE - 0.2);
    f.down = 1;
    expect(run(f, 20)).toBe(false);
    expect(f.things[0].at[2]).toBeCloseTo(0.93, 1);
  });
  it("hangs shelves and lamps all the way down", () => {
    const { shelves, lamps, pieces } = furnish(createRng(1));
    expect([shelves.length, lamps.length]).toEqual([27, 13]);
    expect(pieces.every((p) => p.at.every(Number.isFinite) && p.at[2] > -1 && p.at[2] < PERIOD + 1)).toBe(true);
  });
});
