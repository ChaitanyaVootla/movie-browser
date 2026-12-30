import { describe, expect, it } from "vitest";
import { flat, glide, planWay, reach } from "./way";

const ink = { left: 48, top: 144, width: 418, height: 180 };
const window = { left: 651, top: 0, width: 66, height: 92 };

describe("the way out", () => {
  it("is one unbroken line on every screen", () => {
    for (const way of [planWay(ink, window, false), planWay({ left: 102, top: 187, width: 186, height: 80 }, { left: 69, top: 0, width: 27, height: 37 }, true), planWay(ink, { left: 200, top: 0, width: 87, height: 120 }, false, true)]) {
      way.pieces.slice(1).forEach((p, i) => expect(p.a).toEqual(way.pieces[i].b));
      expect(way.long).toBeGreaterThan(300);
    }
  });
  it("lights up whole only while the sheets meet, and they always meet again", () => {
    const way = planWay(ink, window, false);
    const sheets = [flat(), flat(), flat()];
    expect(reach(way, sheets)).toBe(way.long);
    Object.assign(sheets[2], { x: 260, y: -90, turn: 0.1, vx: 900 });
    expect(reach(way, sheets)).toBeLessThan(way.long);
    let frames = 0;
    while (glide(sheets[2], 1 / 60) && frames < 600) frames++;
    expect(frames).toBeLessThan(200);
    expect(sheets[2]).toEqual(flat());
    expect(reach(way, sheets)).toBe(way.long);
  });
});
