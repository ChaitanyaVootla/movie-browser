import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { Burst } from "./burst";
import { holeOf, onPage } from "./paper-punch";

const scene = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 119, width: 500, height: 205 },
  texts: [{ left: 48, top: 356, width: 540, height: 24 }], still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 },
} as unknown as SurfaceScene;

describe("a punched page", () => {
  it("rips open, stays, and is whole again", () => {
    const b = new Burst(100, 100, 70, 0.3, 2);
    let most = -1;
    let t = 0;
    for (; t < 1.5; t += 1 / 60) {
      expect(b.step(1 / 60)).toBe(true);
      most = Math.max(most, b.flap);
    }
    expect(most).toBeGreaterThan(0.75);
    expect(b.flap).toBeCloseTo(0.64, 1);
    while (b.step(1 / 60) && t < 6) t += 1 / 60;
    expect(t).toBeLessThan(3.2);
    expect(b.flap).toBeCloseTo(-1, 1);
  });
  it("lays no flap on the title or a text", () => {
    const { mid, slices, end } = holeOf(scene);
    slices.forEach((s, i) => {
      const turn = (s.at + (slices[i + 1]?.at ?? end)) / 2;
      const [x, y] = [mid.x - Math.cos(turn) * (s.foot + s.long), mid.y - Math.sin(turn) * (s.foot + s.long)];
      if (y > 119 && y < 324) expect(x).toBeGreaterThan(548);
    });
  });
  it("moves a blow in the hole to the paper beside it", () => {
    const hole = holeOf(scene);
    expect(onPage(hole, 200, 200, 70)).toEqual({ x: 200, y: 200 });
    const moved = onPage(hole, 1200, 260, 70);
    expect(moved.x).toBeLessThan(hole.mid.x - 60);
  });
});
