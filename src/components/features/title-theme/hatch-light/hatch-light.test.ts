import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface/measure";
import { earthOn, Floor } from "./floor";
import { placeHatch, toGround, toScreen } from "./layout";

const desk: SurfaceScene = { width: 1440, height: 540, phone: false, ink: { left: 48, top: 99, width: 480, height: 234 }, texts: [{ left: 62, top: 366, width: 520, height: 44 }], still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 }, end: 1440 } as unknown as SurfaceScene;
const phone: SurfaceScene = { ...desk, width: 390, height: 464, phone: true, ink: { left: 88, top: 187, width: 213, height: 104 }, texts: [{ left: 30, top: 305, width: 304, height: 40 }], still: { left: 0, top: 0, width: 390, height: 219 } };

/** Runs until it rests; gives back the seconds. */
function rest(f: Floor, from = 0): number {
  let t = from;
  while (t < from + 60) {
    t += 1 / 60;
    if (!f.step(1 / 60, t)) return t - from;
  }
  return Infinity;
}

describe("hatch-light", () => {
  it("lays the lid right of the texts and inside the hero", () => {
    for (const s of [desk, phone]) {
      const h = placeHatch(s);
      expect(h.lid.x + h.lid.r).toBeLessThanOrEqual(s.width);
      if (!s.phone) expect(h.lid.x - h.lid.r).toBeGreaterThan(s.ink.left + s.ink.width);
      const p = toScreen(h, 0.3, -0.2);
      const g = toGround(h, p.x, p.y);
      expect([g.x, g.z].map((v) => v.toFixed(3))).toEqual(["0.300", "-0.200"]);
    }
  });

  it("clears under the hand and is covered again later", () => {
    const h = placeHatch(desk);
    const f = new Floor(h, createRng(7));
    const before = earthOn(f);
    for (let i = 0; i < 12; i++) f.stroke({ from: { x: h.lid.x - 130, y: h.lid.y - 50 + i * 8 }, to: { x: h.lid.x + 130, y: h.lid.y - 50 + i * 8 }, speed: 1500 } as never);
    expect(earthOn(f)).toBeLessThan(before * 0.4);
    expect(rest(f)).toBeLessThan(16);
    expect(earthOn(f)).toBeCloseTo(before, 2);
  });

  it("puts the light out after every doing", () => {
    const f = new Floor(placeHatch(phone), createRng(7));
    f.step(0, 0);
    f.alone(1);
    let t = rest(f);
    expect(t).toBeLessThan(10);
    for (const go of [1, 2, 3] as const) {
      f.step(0, t);
      f.click(go, 195, 300);
      const took = rest(f, t);
      expect(took).toBeLessThan(18);
      t += took;
      expect(f.lamp).toBe(0);
    }
  });
});
