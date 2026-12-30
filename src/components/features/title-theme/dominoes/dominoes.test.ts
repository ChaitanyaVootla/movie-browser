import { describe, expect, it } from "vitest";
import { Chain, REST } from "./chain";

const chain = () => new Chain({ x: 400, y: -150, far: 640, high: 9 }, { left: -20, near: 8, cols: 60, rows: 40 });
const run = (c: Chain, seconds: number) => {
  let busy = true;
  for (let t = 0; t < seconds; t += 1 / 60) busy = c.step(1 / 60);
  return busy;
};
const lying = (c: Chain, row: number) => Array.from(c.angle.slice(row * 60, (row + 1) * 60)).filter((a) => a > REST * 0.9).length;

describe("domino chain", () => {
  it("one push opens a V: every row has one more than the row before", () => {
    const c = chain();
    c.tip(2 * 60 + 30, () => 60);
    run(c, 3);
    expect(lying(c, 1)).toBe(0);
    expect([2, 3, 4, 12].map((r) => lying(c, r))).toEqual([1, 2, 3, 11]);
  });

  it("all stand again and it comes to rest", () => {
    const c = chain();
    c.tip(30, () => 0.5);
    expect(run(c, 1)).toBe(true);
    expect(run(c, 5)).toBe(false);
    expect(c.angle.every((a) => a === 0)).toBe(true);
  });

  it("a push on one that lies makes it jump up", () => {
    const c = chain();
    c.tip(39 * 60 + 5, () => 60);
    run(c, 1);
    c.tip(39 * 60 + 5, () => 60);
    run(c, 1);
    expect(c.standing(39 * 60 + 5)).toBe(true);
  });

  it("finds the domino under a point", () => {
    const c = chain();
    for (const i of [70, 1000, 2200]) expect(c.at(c.sx[i], c.sy[i])).toBe(i);
  });
});
