import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { heard, HOME, placeOf } from "./radio";

const scene = (width: number, phone: boolean, ink: object, still: object): SurfaceScene => ({ width, height: 540, phone, ink, still }) as unknown as SurfaceScene;

describe("radio-dial", () => {
  it("hears the thirteenth clearly, the others faintly, the twelfth never", () => {
    expect(heard(HOME)).toBe(1);
    expect(heard(5)).toBeGreaterThan(0.5);
    expect(heard(5)).toBeLessThan(1);
    expect(heard(12)).toBe(0);
    expect(heard(5.5)).toBeLessThan(0.01);
  });

  it("puts the whole scale between the title and the fire", () => {
    const p = placeOf(scene(1440, false, { left: 48, top: 215, width: 500, height: 109 }, { left: 430, top: 0, width: 1010, height: 568 }));
    expect(p.first + 12 * p.step).toBeLessThan(p.glass[2]);
    expect(p.glass[3]).toBeLessThan(215);
    expect(p.knob.x - p.knob.r).toBeGreaterThan(548);
  });

  it("leaves the picture free above the set on a phone, without a knob", () => {
    const p = placeOf(scene(390, true, { left: 65, top: 187, width: 260, height: 57 }, { left: 0, top: 0, width: 390, height: 219 }));
    expect(p.top).toBeGreaterThan(90);
    expect(p.first + 12 * p.step).toBeLessThan(390);
    expect(p.knob.r).toBe(0);
  });
});
