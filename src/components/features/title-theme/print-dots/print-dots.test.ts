import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { pageOf } from "./print-dots";

const scene = (over: Partial<SurfaceScene>): SurfaceScene => ({
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 152, width: 500, height: 172 }, texts: [],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 }, ...over,
});

describe("pageOf", () => {
  it("ends the print before him", () => {
    const page = pageOf(scene({}));
    expect(page.own).toBe(true);
    expect(page.edge[1]).toBeLessThan(480 + 0.365 * 960);
    expect(page.edge[0]).toBeLessThan(page.edge[1]);
  });
  it("prints no page where he stands under the title", () => {
    expect(pageOf(scene({ width: 820, height: 800, still: { left: -300, top: 0, width: 1420, height: 800 } })).own).toBe(false);
  });
  it("counts upwards on a phone: all below the picture is printed, the picture is not", () => {
    const { edge, join } = pageOf(scene({ width: 390, height: 480, phone: true, ink: { left: 50, top: 185, width: 280, height: 90 }, still: { left: 0, top: 0, width: 390, height: 220 } }));
    const at = (y: number) => join[2] * 100 + join[3] * y;
    expect(at(300)).toBeLessThan(edge[0]);
    expect(at(60)).toBeGreaterThan(edge[1]);
  });
});
