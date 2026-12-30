import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { HIM, shapeOf } from "./candy-paint";

const scene = (width: number, height: number, phone: boolean, ink: [number, number, number, number], still: [number, number, number, number]) =>
  ({ width, height, phone, corner: { x: 0, y: 0 }, texts: [], people: [], ink: { left: ink[0], top: ink[1], width: ink[2], height: ink[3] }, still: { left: still[0], top: still[1], width: still[2], height: still[3] } }) as unknown as SurfaceScene;

describe("shapeOf", () => {
  it("ends the fender before him and carries the title on a desktop", () => {
    const s = scene(1440, 536, false, [48, 204, 500, 97], [486, 0, 954, 536]);
    const { body } = shapeOf(s);
    expect(body[0] + body[2]).toBeLessThan(486 + HIM * 954);
    expect(body[0] + body[2]).toBeGreaterThan(548);
    expect(body[1] - body[3]).toBeLessThan(204);
  });
  it("carries the land into the still on a wide page, past the still's dark edge", () => {
    for (const [height, width] of [[500, 889], [360, 640]]) {
      const left = 1920 - width;
      const { land } = shapeOf(scene(1920, height, false, [48, 180, 500, 97], [left, 0, width, height]));
      expect(land[0]).toBeGreaterThan(left + 90);
      expect(land[1]).toBeLessThan(left + HIM * width);
      expect(land[1]).toBeGreaterThan(land[0]);
    }
  });
  it("stays under his wheels on a phone", () => {
    const s = scene(390, 460, true, [27, 188, 336, 65], [-20, 0, 430, 200]);
    const { body } = shapeOf(s);
    expect(body[1] - body[3]).toBeGreaterThanOrEqual(0.7 * 200);
    expect(body[1] - body[3]).toBeLessThan(188);
  });
});
