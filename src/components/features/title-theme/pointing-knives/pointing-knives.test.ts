import { describe, expect, it } from "vitest";
import { bladesOf, EACH, STAGE } from "./blades";
import { aimOf, endOf, hang, roomOf, step } from "./field";

const wide = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 72, width: 340, height: 252 }, texts: [{ left: 48, top: 355, width: 260, height: 26 }, { left: 48, top: 420, width: 314, height: 90 }],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [{ x: 850, y: 160 }, { x: 1400, y: 60 }, { x: 1300, y: 500 }], corner: { x: 0, y: 0 },
};
const him = { x: 1140, y: 230, z: 70 };

describe("pointing-knives", () => {
  it("makes whole meshes with unit normals, the point furthest out", () => {
    const all = bladesOf();
    expect(all).toHaveLength(STAGE + 1);
    for (const { data, list, tip, end } of all) {
      expect(data.every(Number.isFinite)).toBe(true);
      expect(Math.max(...list)).toBeLessThan(data.length / EACH);
      let [least, most] = [0, 0];
      for (let i = 0; i < data.length; i += EACH) {
        [least, most] = [Math.min(least, data[i]), Math.max(most, data[i])];
        expect(Math.hypot(data[i + 3], data[i + 4], data[i + 5])).toBeCloseTo(1, 3);
      }
      expect(Math.abs(most - tip)).toBeLessThan(6);
      expect(Math.abs(least - end)).toBeLessThan(6);
    }
  });

  it("hangs many, clear of the texts and of the people", () => {
    const field = hang(wide, roomOf(wide), him);
    expect(field.length).toBeGreaterThan(14);
    expect(field[0].kind).toBe(STAGE);
    for (const o of field.slice(1)) {
      expect(o.home.x + o.long * 0.6).toBeLessThan(860);
      for (const q of wide.texts) expect(o.home.x > q.left && o.home.x < q.left + q.width && o.home.y > q.top && o.home.y < q.top + q.height).toBe(false);
    }
  });

  it("turns every point to what it suspects and comes to rest there", () => {
    for (const o of hang(wide, roomOf(wide), him)) {
      o.turn = 2;
      let moves = true;
      for (let i = 0; i < 600 && moves; i++) moves = step(o, him, 1 / 60, i / 60, 1, 0);
      expect(moves).toBe(false);
      const [x, y] = endOf(o, 0.6);
      const [turn] = aimOf(o, him);
      expect(Math.cos(Math.atan2(y - o.y, x - o.x) - turn)).toBeGreaterThan(0.999);
    }
  });
});
