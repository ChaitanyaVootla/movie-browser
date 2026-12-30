import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { himAt, middleOf, placed, placesOf, type Photo } from "./instant-photos";

const scene = (over: Partial<SurfaceScene>): SurfaceScene => ({
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 236, width: 500, height: 66 },
  texts: [{ left: 48, top: 334, width: 550, height: 46 }, { left: 48, top: 420, width: 314, height: 88 }],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 }, ...over,
});
const photo = (over: Partial<Photo>): Photo => ({ place: placesOf(scene({}))[0], kind: 0, state: 0, dev: 1, away: 0, mid: 0, swing: 0, pace: 0, run: 0, who: [0, 0, 0, 0], ...over });

describe("placesOf", () => {
  it("hangs the row above the title and leaves him free", () => {
    const s = scene({});
    const row = placesOf(s).filter((p) => p.y < s.ink.top);
    expect(row.length).toBeGreaterThanOrEqual(5);
    for (const p of row) {
      expect(p.y + p.wide * 0.6).toBeLessThan(s.ink.top + 6);
      expect(p.x).toBeLessThan(himAt(s, p.y) + p.wide * 0.12);
    }
  });
  it("keeps only the ones left of his head on a phone", () => {
    const places = placesOf(scene({ width: 390, height: 420, phone: true, ink: { left: 40, top: 184, width: 310, height: 40 }, still: { left: 0, top: 0, width: 390, height: 219 } }));
    expect(places).toHaveLength(2);
    for (const p of places) expect(p.x + p.wide * 0.5).toBeLessThan(150);
  });
});

describe("placed", () => {
  it("is at its place, out of sight when pulled away, large at the end", () => {
    const middle = middleOf(scene({}), 150);
    const p = photo({});
    const [x, y, , k] = placed(p, middle);
    expect([x, y, k]).toEqual([expect.closeTo(p.place.x), expect.closeTo(p.place.y), 1]);
    expect(placed(photo({ away: 1 }), middle)[1]).toBeLessThan(-p.place.wide / 2);
    expect(placed(photo({ mid: 1 }), middle)).toEqual([expect.closeTo(middle.x), expect.closeTo(middle.y), expect.closeTo(0), expect.closeTo(middle.scale)]);
  });
});
