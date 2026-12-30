import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { areaOf, edgeOf, further } from "./stick";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
const page = (width: number, height: number, still: number, more = {}) => ({ width, height, phone: false, ink: box(48, 200, 500, 130), still: box(still, 0, width - still, height), texts: [], people: [], ...more }) as unknown as SurfaceScene;

describe("where the ground ends", () => {
  it("up to 1440 and on a phone it stays with the title", () => {
    for (const s of [page(1440, 540, 480), page(820, 540, 0), page(390, 540, 0, { phone: true })]) expect(further(s)).toEqual([0, 0]);
    expect(edgeOf(page(1440, 540, 480))[0]).toBe(668);
    expect(areaOf(page(1440, 540, 480)).width).toBe(968);
  });

  it("on a wide page it reaches under the still's left edge, and no further than the canvas", () => {
    const s = page(1920, 564, 917);
    const [ax, , nx, ny] = edgeOf(s);
    expect(ax).toBeCloseTo(917 + 0.06 * 1003);
    const foot = ax - (ny / nx) * 564;
    expect(foot).toBeCloseTo(917 + 0.36 * 1003);
    expect(areaOf(s).width).toBeGreaterThan(foot);
  });
});
