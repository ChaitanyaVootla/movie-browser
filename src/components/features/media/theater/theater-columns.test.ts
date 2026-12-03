import { describe, expect, it } from "vitest";
import { GRID_MIN_WIDTH, MAX_TILE, MIN_TILE, queueGridColumns, tileHeight } from "./theater-columns";

// The list's inner box beside a 1120×630 stage (12px of list padding off the panel).
const AT_2560 = { width: 1293, height: 618 };
const AT_1920 = { width: 653, height: 618 };

describe("queueGridColumns", () => {
  it("leaves narrow panels to CSS (a list of rows)", () => {
    expect(queueGridColumns({ width: GRID_MIN_WIDTH - 1, height: 618, count: 10 })).toBeNull();
    expect(queueGridColumns({ width: 300, height: 570, count: 10 })).toBeNull();
    expect(queueGridColumns({ ...AT_2560, count: 0 })).toBeNull();
    expect(queueGridColumns({ width: 0, height: 0, count: 10 })).toBeNull();
  });

  it("home at 2560 (ten trailers): four columns, rows past the panel's foot", () => {
    expect(queueGridColumns({ ...AT_2560, count: 10 })).toBe(4);
  });

  it("seven videos at 2560: three columns, not four with a two-card hole under them", () => {
    const cols = queueGridColumns({ ...AT_2560, count: 7 });
    expect(cols).toBe(3);
    const tile = (AT_2560.width - 2 * 4) / 3;
    expect(Math.ceil(7 / 3) * tileHeight(tile)).toBeGreaterThanOrEqual(AT_2560.height);
  });

  it("at 1920 the panel holds two columns", () => {
    expect(queueGridColumns({ ...AT_1920, count: 10 })).toBe(2);
    expect(queueGridColumns({ ...AT_1920, count: 4 })).toBe(2);
  });

  it("never makes a card narrower than 18rem or wider than 30rem", () => {
    for (let width = GRID_MIN_WIDTH; width <= 2400; width += 37) {
      for (const count of [1, 2, 3, 5, 7, 10, 20]) {
        const cols = queueGridColumns({ width, height: 618, count });
        expect(cols).not.toBeNull();
        const tile = (width - ((cols ?? 1) - 1) * 4) / (cols ?? 1);
        expect(tile).toBeGreaterThanOrEqual(MIN_TILE);
        // A single column may only be wider than MAX_TILE when two would be narrower than MIN_TILE.
        if ((cols ?? 1) > 1 || width >= 2 * MIN_TILE + 4) expect(tile).toBeLessThanOrEqual(MAX_TILE + 1);
      }
    }
  });

  it("few videos get the largest cards allowed", () => {
    expect(queueGridColumns({ ...AT_2560, count: 2 })).toBe(3);
  });
});
