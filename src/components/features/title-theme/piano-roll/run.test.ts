import { describe, expect, it } from "vitest";
import { Roll } from "./run";

const settle = (roll: Roll, from: number) => {
  let now = from;
  let frames = 0;
  while (roll.step(1 / 60, now) && frames < 2000) {
    now += 1 / 60;
    frames++;
  }
  return frames;
};

describe("the roll", () => {
  it("follows the hand, runs on after a fling and rests on a title", () => {
    const roll = new Roll(330);
    for (let i = 0; i < 12; i++) {
      roll.pull(20, i / 60);
      roll.step(1 / 60, i / 60);
    }
    const let_go = roll.at;
    expect(let_go).toBeCloseTo(240);
    expect(settle(roll, 0.3)).toBeLessThan(200);
    expect(Math.abs(roll.at % 330)).toBe(0);
  });
  it("comes back after a small pull and after a whole turn", () => {
    const roll = new Roll(330);
    roll.pull(40, 0);
    settle(roll, 1);
    expect(roll.at).toBe(0);
    roll.turn(-1, 1.7);
    expect(settle(roll, 5)).toBeGreaterThan(90);
    expect(roll.at % 330 === 0).toBe(true);
  });
  it("runs wild and stands at a title when it stops", () => {
    const roll = new Roll(330);
    for (let i = 0; i < 90; i++) roll.wild(i / 90, 1 / 60);
    expect(roll.blur).toBe(1);
    roll.wild(0, 1 / 60);
    expect(roll.blur).toBe(0);
    expect(settle(roll, 9)).toBe(0);
  });
});
