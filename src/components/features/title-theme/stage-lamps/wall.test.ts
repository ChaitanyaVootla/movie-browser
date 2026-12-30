import { describe, expect, it } from "vitest";
import { BIG_BULBS, BULBS, LINE_AT } from "./bulbs";
import { gridAt, lampAt, wallFor } from "./wall";

const INK = { left: 48, top: 159, width: 500, height: 165 };

describe("the wall of lamps", () => {
  it("finds the lamp under a point again, on every screen", () => {
    for (const w of [wallFor(1440, INK, false), wallFor(1024, INK, false), wallFor(390, { left: 73, top: 188, width: 243, height: 80 }, true)])
      for (const [col, row] of [[-1, 0], [-9, 7], [-17, 14]]) {
        const p = lampAt(w, col, row);
        const g = gridAt(w, p.x, p.y);
        expect(g.x).toBeCloseTo(col, 6);
        expect(g.y).toBeCloseTo(row, 6);
      }
  });

  it("comes towards us to the left: lamps there stand further apart", () => {
    const w = wallFor(1440, INK, false);
    const apart = (col: number) => lampAt(w, col + 1, 0).x - lampAt(w, col, 0).x;
    expect(apart(-16)).toBeGreaterThan(apart(-2) * 1.15);
  });

  it("ends before the guitarist and keeps the singer in the hero", () => {
    for (const width of [768, 820, 1024, 1280, 1440, 1920, 2560]) {
      const w = wallFor(width, INK, false);
      const at = (share: number) => width - 960 + share * 960 + w.shift;
      expect(w.end - w.lean * 310, `elbow at ${width}`).toBeLessThan(at(0.145));
      expect(at(0.8), `singer at ${width}`).toBeLessThan(width);
    }
  });

  it("has whole groups of bulbs, each line in its own place", () => {
    expect(BULBS.length % 4).toBe(0);
    expect(BIG_BULBS % 2).toBe(0);
    BULBS.forEach((v, i) => i % 2 && expect(v < LINE_AT).toBe(i < BIG_BULBS * 2));
  });
});
