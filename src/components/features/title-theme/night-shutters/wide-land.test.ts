import { describe, expect, it } from "vitest";
import { piecesOf, stripOf } from "./wide-land";

const still = (left: number, width: number) => ({ left, top: 0, width, height: (width * 9) / 16 });

describe("wide land", () => {
  it("is not there up to a page of 1440 px, nor where our own thing reaches into the still", () => {
    expect(stripOf(still(480, 960), 500)).toBe(0);
    expect(stripOf(still(0, 820), 500)).toBe(0);
    expect(stripOf(still(917, 1003), 1100)).toBe(0);
  });

  it("comes in over a few px of the window, and is whole on a wide page", () => {
    const some = stripOf(still(550, 960), 500);
    expect(some).toBeGreaterThan(0);
    expect(some).toBeLessThan(1);
    expect(stripOf(still(917, 1003), 700)).toBe(1);
  });

  it("folds the piece there and back without a gap, as far as it has to", () => {
    const all = piecesOf(900, 200, 0, 350);
    expect(all).toEqual([
      { x: 700, mirrored: true },
      { x: 500, mirrored: false },
      { x: 300, mirrored: true },
    ]);
  });

  it("lays pieces that melt one over the other, never mirrored, the first over the still's edge", () => {
    const all = piecesOf(900, 200, 50, 500);
    expect(all.map((p) => p.x)).toEqual([750, 600, 450]);
    expect(all.some((p) => p.mirrored)).toBe(false);
    expect(all[0].x + 200).toBe(950);
  });

  it("ends, however thin the piece is", () => {
    expect(piecesOf(900, 2, 0, 0).length).toBe(12);
  });
});
