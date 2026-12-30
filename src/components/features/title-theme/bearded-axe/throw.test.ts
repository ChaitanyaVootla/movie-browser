import { describe, expect, it } from "vitest";
import { Flight, inWood, LEAN, placeAxe, reach, toScreen, toWorld, turned, within } from "./throw";

const DESK = { width: 1440, height: 540, still: { left: 480, top: 0, width: 960, height: 540 } } as Parameters<typeof placeAxe>[0];
const p = placeAxe(DESK);

describe("the beam's space", () => {
  it("goes from the page to the beam's top and back to the same place", () => {
    for (const [x, y] of [[90, 330], [600, 340], [700, 350]]) {
      const o = toScreen(p, toWorld(p, x, y, 1, 0));
      expect(o.x).toBeCloseTo(x, 4);
      expect(o.y).toBeCloseTo(y, 4);
    }
  });
  it("lets the axe bite on the page only, before the beam's end", () => {
    const lane = reach(p, 1440);
    expect(toScreen(p, [lane[0], 0, 0.1]).x).toBeGreaterThan(40);
    expect(lane[1]).toBeLessThan(p.beam[2]);
    expect(within(99, lane)).toBe(lane[1]);
  });
});

describe("the throw", () => {
  it("ends exactly in the wood where it was sent, after whole turns, and goes up on the way", () => {
    const f = new Flight({ at: inWood(0, LEAN), lean: LEAN }, { at: inWood(-2, LEAN), lean: LEAN }, 0.7, 1.4, 2);
    let top = -9;
    let turnedBy = 0;
    let last = f.step(0);
    for (let i = 0; i < 200 && !last.done; i++) {
      last = f.step(1 / 60);
      top = Math.max(top, last.at[1] + turned(last.lean, 0.25, -0.2)[1]);
      if (!last.done) turnedBy = last.lean - LEAN;
    }
    expect(last.done).toBe(true);
    expect(last.at).toEqual(inWood(-2, LEAN));
    expect(last.lean).toBe(LEAN);
    expect(top).toBeGreaterThan(1.4);
    expect(turnedBy).toBeGreaterThan(Math.PI * 3.6);
  });
});
