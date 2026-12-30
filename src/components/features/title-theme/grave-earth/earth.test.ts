import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import { areaOf, lineOf } from "./earth";
import { Loose } from "./ground/loose";
import { earth, ROOT } from "./soil";

const desk: SurfaceScene = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 129, width: 500, height: 195 }, texts: [], people: [],
  still: { left: 480, top: 0, width: 960, height: 540 }, corner: { x: 0, y: 0 },
};
const WORLD = { fall: 1000, back: 900, drag: 0.5, rub: 2, glsl: "", sun: [0, 0, 1], light: [1, 1, 1], shade: [0, 0, 0] } as const;

describe("grave-earth", () => {
  it("ends the earth at the still's band of light and stays off the bride", () => {
    const [x, y, nx, ny] = lineOf(desk);
    const into = (px: number, py: number) => (px - x) * nx + (py - y) * ny;
    expect(into(200, 200)).toBeGreaterThan(300);
    expect(into(1150, 200)).toBeLessThan(0);
    expect(areaOf(desk).width).toBeLessThan(1440 * 0.8);
  });

  it("lays the same ground for the same seed, with roots in it", () => {
    const area = { left: 0, top: 0, width: 200, height: 120 };
    const a = earth(createRng(3), area, desk.ink, 1);
    expect(a).toEqual(earth(createRng(3), area, desk.ink, 1));
    expect(a.some((b) => b[5] === ROOT)).toBe(true);
    expect(a.every((b) => b.every(Number.isFinite))).toBe(true);
  });

  it("what flies comes down and is gone", () => {
    const loose = new Loose(null, { left: 0, top: 0, width: 600, height: 400 }, createRng(1), WORLD, "", 7, "test");
    loose.fling({ n: 900, x: 300, y: 200, wide: 40, r: [1, 6], speed: 300, angle: -Math.PI / 2, spread: 2, out: 200, tone: [0, 0.5] });
    expect(loose.list.length).toBeLessThanOrEqual(700);
    let steps = 0;
    while (loose.step(1 / 60) && steps < 1000) steps++;
    expect(steps).toBeLessThan(400);
    expect(loose.list).toHaveLength(0);
  });
});
