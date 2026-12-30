import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { skyOf, stoneOf } from "./rain-marble";

const scene = (over: Partial<Record<string, unknown>>) =>
  ({
    width: 1440, height: 540, phone: false,
    ink: { left: 48, top: 238, width: 500, height: 63 },
    texts: [{ left: 48, top: 334, width: 580, height: 44 }],
    people: [{ x: 888, y: 290 }, { x: 1040, y: 400 }],
    ...over,
  }) as unknown as SurfaceScene;

describe("stoneOf", () => {
  it("ends the stone behind the title and before the soldier", () => {
    const s = stoneOf(scene({}));
    expect(s.right).toBeGreaterThan(548 + 12);
    expect(s.right + s.deep).toBeLessThan(888);
  });
  it("ends above the first text and holds the whole title", () => {
    const s = stoneOf(scene({}));
    expect(s.foot).toBeLessThanOrEqual(334);
    expect(s.top).toBeLessThan(238);
    expect(s.foot).toBeGreaterThan(238 + 63);
  });
  it("leaves the stone out where the soldier stands at the title", () => {
    expect(stoneOf(scene({ width: 820, people: [{ x: 120, y: 290 }] })).right).toBe(0);
  });
  it("runs across the whole phone", () => {
    const s = stoneOf(scene({ width: 390, height: 423, phone: true, ink: { left: 52, top: 187, width: 286, height: 36 }, texts: [{ left: 16, top: 236, width: 350, height: 40 }] }));
    expect(s.right).toBeGreaterThan(390);
    expect(s.foot).toBeLessThan(236);
  });
});

describe("skyOf", () => {
  it("covers his picture's dark edge up to 1440 px, and leaves the sky open right of the stone on wide pages", () => {
    expect(skyOf({ left: 480, top: 0, width: 960, height: 540 }, 700, 1)).toEqual([760, 930]);
    const [whole, gone] = skyOf({ left: 917, top: 0, width: 1003, height: 564 }, 700, 1);
    expect(whole).toBeLessThan(700);
    expect(gone).toBeLessThan(750);
  });
});
