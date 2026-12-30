import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { placeOf } from "./road-lights";

const scene = (over: Partial<SurfaceScene>): SurfaceScene =>
  ({
    width: 1440, height: 580, phone: false, texts: [], people: [], corner: { x: 0, y: 0 },
    ink: { left: 48, top: 282, width: 500, height: 42 }, still: { left: 478, top: 0, width: 962, height: 541 }, ...over,
  }) as SurfaceScene;

describe("where the car stands", () => {
  it("has its lamps on the photo's lamp, the road under them and ends before the first brother", () => {
    const at = placeOf(scene({}));
    expect(at.right.x).toBeCloseTo(478 + 0.26 * 962);
    expect(at.left.x).toBeLessThan(at.right.x);
    expect(at.bed).toBeGreaterThan(at.right.y);
    expect(at.edge).toBeGreaterThan(at.right.x);
    expect(at.edge).toBeLessThan(478 + 0.465 * 962);
  });

  it("aims at the title on a phone, to the left of the car on a desk", () => {
    expect(placeOf(scene({})).rest.x).toBeLessThan(478);
    const ink = { left: 30, top: 190, width: 330, height: 28 };
    const phone = placeOf(scene({ width: 390, height: 415, phone: true, ink, still: { left: 0, top: 0, width: 390, height: 219 } }));
    expect(phone.rest.y).toBeGreaterThanOrEqual(ink.top);
    expect(phone.rest.x).toBeLessThan(ink.left + ink.width);
  });
});
