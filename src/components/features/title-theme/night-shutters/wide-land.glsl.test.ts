import { describe, expect, it } from "vitest";
import { goesOn, wideness } from "./wide-land.glsl";

const still = (left: number, width: number) => ({ left, top: 0, width, height: width * 0.5625 });

describe("the still going on inside a prop's own shader", () => {
  it("is off up to a page of 1440 px, on a tablet and on a phone", () => {
    for (const s of [still(480, 960), still(0, 820), still(0, 390)]) {
      expect(goesOn(s, [0.17, 0.3], 0.45)).toEqual([0, 0, 0]);
      expect(wideness(s)).toBe(0);
    }
  });

  it("gives the piece in css px, and melts less than all of it", () => {
    const [from, wide, melt] = goesOn(still(917, 1003), [0.17, 0.3], 0.45);
    expect(from).toBeCloseTo(917 + 170.51);
    expect(wide).toBeCloseTo(130.39);
    expect(melt).toBeCloseTo(0.45 * wide);
    expect(wideness(still(917, 1003))).toBe(1);
  });
});
