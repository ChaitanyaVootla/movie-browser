import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { Rope } from "./rope";
import { curlOf } from "./water";

const scene = (over: Partial<SurfaceScene>): SurfaceScene => ({
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 57, width: 474, height: 216 }, texts: [], still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 }, ...over,
});

describe("the drawn water", () => {
  it("lies on the way the hand came, also when the browser sent two events only", () => {
    const rope = new Rope(9, 74);
    rope.start({ x: 100, y: 200 });
    rope.lead({ x: 700, y: 200 });
    for (let i = 0; i < 40; i++) rope.step(1 / 60, true);
    expect(rope.points[0].x).toBeCloseTo(700, 0);
    expect(rope.points[4].x).toBeCloseTo(700 - 4 * 74, 0);
    expect(rope.points.every((p) => Math.abs(p.y - 200) < 1)).toBe(true);
  });
  it("never leaves numbers a shader cannot use when the hand stays on one spot", () => {
    const rope = new Rope(9, 74);
    rope.start({ x: 100, y: 200 });
    for (let i = 0; i < 90; i++) {
      rope.lead({ x: 100 + Math.sin(i) * 9, y: 200 + Math.cos(i * 1.7) * 9 });
      rope.step(1 / 60, i < 60);
    }
    expect(rope.flat().every(Number.isFinite)).toBe(true);
  });
});

describe("where the wave stands", () => {
  it("ends left of the people and beside the title on a wide page", () => {
    const c = curlOf(scene({}));
    expect(c.over).toBe(false);
    expect(c.right).toBeGreaterThan(48 + 474 + 100);
    expect(c.right).toBeLessThan(480 + 0.33 * 960);
  });
  it("is smaller where the title stands on the people", () => {
    const c = curlOf(scene({ width: 820, still: { left: -10, top: 0, width: 960, height: 540 } }));
    expect(c.over).toBe(true);
    expect(c.size).toBeLessThan(1);
  });
});
