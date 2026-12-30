import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Cards, GONE, MOST_CARDS } from "./cards";

const wall = () => new Cards({ left: 0, top: 0, px: 60, py: 90, cols: 6, rows: 4 }, (c, r) => (c === 5 ? GONE : r === 3 ? 1 : 0));
const run = (w: Cards) => {
  let steps = 0;
  while (w.step(1 / 60) && steps < 2000) steps++;
  return steps;
};

describe("cards", () => {
  it("a fast stroke of two events finds every card on its way, and only cards", () => {
    const hit = wall().under({ x: 10, y: 45 }, { x: 350, y: 45 }, 50);
    expect(hit).toEqual([0, 1, 2, 3, 4]);
  });

  it("a flipped card goes home and the wall comes to rest", () => {
    const w = wall();
    const rng = createRng(1);
    w.flip(2, 1, 0, 1, rng);
    w.flip(2, 1, 0, 1, rng);
    for (let i = 0; i < 45; i++) w.step(1 / 60);
    expect(w.at[2]).toBeCloseTo(1, 1);
    expect(run(w)).toBeLessThan(200);
    expect(w.at[2]).toBe(0);
  });

  it("vanished cards come back however often it is asked for", () => {
    const w = wall();
    for (let n = 0; n < 3; n++) for (let i = 0; i < w.at.length; i++) {
      w.turn(i, GONE, 0, 0.3, true);
      w.turn(i, 2, 0.2, 0.4);
    }
    run(w);
    expect(w.at[0]).toBe(0);
    expect(w.at[5]).toBe(GONE);
    expect(w.at[18]).toBe(1);
    expect(w.numbers()).toHaveLength(MOST_CARDS);
  });
});
