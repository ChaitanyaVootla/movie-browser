import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { AJAR, doorOf, manBeside } from "./door";

const desk: SurfaceScene = {
  width: 1440, height: 540, phone: false,
  ink: { left: 48, top: 71, width: 499, height: 231 },
  texts: [{ left: 62, top: 335, width: 536, height: 20 }, { left: 62, top: 357, width: 52, height: 20 }, { left: 48, top: 422, width: 314, height: 32 }],
  still: { left: 581, top: 0, width: 960, height: 540 },
  people: [], corner: { x: 0, y: 0 },
};
const phone: SurfaceScene = {
  ...desk, width: 390, height: 491, phone: true,
  ink: { left: 83, top: 187, width: 225, height: 104 },
  texts: [{ left: 31, top: 305, width: 335, height: 18 }, { left: 38, top: 377, width: 314, height: 32 }],
  still: { left: 0, top: 0, width: 390, height: 219 },
};

describe("nailed-door", () => {
  it.each([["desktop", desk], ["phone", phone]])("%s: the painted title fits on the door and stands where the page has it while the door is ajar", (_, s) => {
    const d = doorOf(s);
    const half = (s.ink.width * d.paint.k) / 2;
    expect(d.paint.x - half).toBeGreaterThan(0);
    expect(d.paint.x + half).toBeLessThan(d.wide);
    expect(d.seen(d.paint.x - half, d.paint.y, AJAR).x).toBeCloseTo(s.ink.left, 0);
  });
  it("ajar there is a gap of a hand's width, shut there is none", () => {
    const d = doorOf(desk);
    expect(d.x1 - d.seen(d.wide, 200, AJAR).x).toBeGreaterThan(50);
    expect(d.seen(d.wide, 200, 0).x).toBeCloseTo(d.x1, 5);
  });
  it("boards go over the frame and stay off the words", () => {
    const d = doorOf(desk);
    for (const at of d.slots) {
      expect(at.x + d.half).toBeGreaterThan(d.x1 + 20);
      for (const t of desk.texts) expect(at.x - d.half > t.left + t.width || Math.abs(at.y - t.top - t.height / 2) > 18 + t.height / 2).toBe(true);
    }
  });
  it("he stands beside the title, on a tablet too", () => {
    for (const [hero, still, right] of [[{ width: 1440, height: 540 }, { left: 480, top: 0, width: 960, height: 540 }, 547], [{ width: 820, height: 600 }, { left: -247, top: 0, width: 1067, height: 600 }, 481]] as const) {
      const m = manBeside(hero, still, right);
      expect(m.left + 0.52 * still.width * m.scale).toBeGreaterThan(right + 100);
    }
  });
});
