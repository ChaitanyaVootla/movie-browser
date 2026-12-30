import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { breath, HEAD, slitOf, starLeft } from "./plastic-wrap";

const scene = (over: Partial<SurfaceScene>): SurfaceScene => ({
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 111, width: 500, height: 213 }, texts: [],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 }, ...over,
});

describe("plastic-wrap", () => {
  it("breathes in and is at rest again", () => {
    expect(breath(0)).toBe(0);
    expect(breath(1.2)).toBe(1);
    expect(breath(3.4)).toBe(0);
  });
  it("a star is there at once and heals to nothing", () => {
    expect(starLeft(0.09)).toBe(1);
    expect(starLeft(11.1)).toBe(0);
  });
  it("the slit crosses the title wherever it was clicked and ends before his head", () => {
    const s = scene({});
    for (const y of [0, 200, 530]) {
      const [x0, y0, x1, y1] = slitOf(s, y);
      const middle = y0 + ((y1 - y0) * (298 - x0)) / (x1 - x0);
      expect(middle).toBeGreaterThan(111);
      expect(middle).toBeLessThan(324);
      expect(x1).toBeLessThan(s.still.left + HEAD * s.still.width);
      expect(x1).toBeGreaterThan(548);
    }
  });
});
