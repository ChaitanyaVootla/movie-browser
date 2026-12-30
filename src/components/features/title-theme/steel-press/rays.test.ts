import { describe, expect, it } from "vitest";
import { rayOn } from "./rays";

const hero = { width: 1920, height: 564, logo: { left: 48, top: 220, width: 500, height: 90 }, still: { left: 900, top: 0, width: 1000, height: 560 } };

describe("the still's rays", () => {
  it("go on from their own end in their own direction to the press", () => {
    const [x, y, tx, ty] = rayOn(hero, 640, [0.05, 0.5, 0.4, 0.02, 1]);
    expect([x, y]).toEqual([950, 280]);
    expect(tx).toBe(640);
    // It falls to the right, so to the left it climbs: 0.31 of the width, 0.4 of the height for a whole one.
    expect(ty).toBeCloseTo(280 - 0.31 * 0.4 * 560);
  });

  it("some are lost on the way", () => {
    const [x, , tx] = rayOn(hero, 640, [0.05, 0.5, 0, 0.02, 0.5]);
    expect(tx).toBeCloseTo((x + 640) / 2);
  });
});
