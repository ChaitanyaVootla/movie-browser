import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { drumOf, groupBehind, onSkin } from "./drum";

const desk: SurfaceScene = {
  width: 1440, height: 540, phone: false,
  ink: { left: 48, top: 131, width: 500, height: 171 },
  texts: [{ left: 62, top: 335, width: 520, height: 42 }, { left: 48, top: 422, width: 314, height: 32 }, { left: 48, top: 467, width: 280, height: 40 }],
  still: { left: 480, top: 0, width: 960, height: 540 },
  people: [], corner: { x: 0, y: 0 },
};
const phone: SurfaceScene = { ...desk, width: 390, height: 491, phone: true, ink: { left: 43, top: 187, width: 304, height: 104 }, texts: [{ left: 31, top: 303, width: 340, height: 38 }], still: { left: 0, top: 0, width: 390, height: 219 } };

describe("jungle-drums", () => {
  it.each([["desktop", desk], ["phone", phone]])("%s: the title stands on the skin with both ends", (_, s) => {
    const d = drumOf(s);
    // The low middle line of the logo is what stands on it; its corners hang a little over the rim at most.
    for (const x of [0.16, 0.84]) expect(Math.hypot((s.ink.left + s.ink.width * x - d.cx) / d.rx, (d.base - d.cy) / d.ry)).toBeLessThan(0.9);
    expect(d.cy + d.ry).toBeLessThan(s.texts[0].top + 24);
  });
  it("the drum ends before the group", () => {
    const d = drumOf(desk);
    expect(d.cx + d.rx).toBeLessThan(480 + 0.28 * 960 - 60);
  });
  it("every place strikes the skin", () => {
    const d = drumOf(desk);
    for (const [x, y] of [[0, 0], [300, 200], [1400, 530], [620, 260]]) {
      const u = onSkin(d, x, y);
      expect(Math.hypot(u.x, u.y)).toBeLessThanOrEqual(0.881);
    }
    expect(onSkin(d, d.cx, d.cy)).toEqual({ x: 0, y: 0 });
  });
  it("on a tablet the four are smaller and right of the middle", () => {
    const m = groupBehind({ width: 820, height: 600 }, { left: -247, top: 0, width: 1067, height: 600 }, 532);
    expect(m.scale).toBeLessThan(0.7);
    expect(m.left + 0.28 * 1067 * m.scale).toBeGreaterThan(360);
    expect(m.left + 0.985 * 1067 * m.scale).toBeLessThanOrEqual(820);
  });
});
