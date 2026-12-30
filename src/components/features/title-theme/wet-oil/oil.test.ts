import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { beside, GAP, lanesOf, pulseAt } from "./oil";

const scene = (still: { left: number; top: number; width: number; height: number }, width = 1440, phone = false): SurfaceScene =>
  ({ width, height: 540, phone, ink: { left: 48, top: 228, width: 500, height: 96 }, still }) as unknown as SurfaceScene;

describe("wet-oil", () => {
  it("lets a spark run out and go dark", () => {
    expect(pulseAt(0)).toEqual({ far: 0, much: 0 });
    expect(pulseAt(0.3).much).toBe(1);
    expect(pulseAt(1)).toEqual({ far: 1, much: 0 });
  });

  it("begins the paint at the picture, but never before the end of the title", () => {
    expect(lanesOf(scene({ left: 770, top: 0, width: 1150, height: 647 }, 1920)).x).toBe(770);
    expect(lanesOf(scene({ left: 256, top: 0, width: 1138, height: 640 }, 820)).x).toBe(548 + GAP);
  });

  it("shows her hair beside the title on narrow screens and the end of the braid on wide ones", () => {
    expect(beside(820)).toBeGreaterThan(0.2);
    expect(beside(1440)).toBe(0);
  });
});
