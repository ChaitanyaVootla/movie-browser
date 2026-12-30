import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { placeOf, risen } from "./cave";
import { MOST_DROPS } from "./cave.glsl";

const scene = (phone: boolean): SurfaceScene =>
  ({
    width: phone ? 390 : 1440,
    height: phone ? 400 : 540,
    phone,
    ink: phone ? { left: 39, top: 187, width: 312, height: 42 } : { left: 48, top: 266, width: 500, height: 67 },
    still: phone ? { left: 0, top: 0, width: 390, height: 219 } : { left: 480, top: 0, width: 960, height: 540 },
  }) as unknown as SurfaceScene;

describe("cave-drip", () => {
  it("lets a drop start fast and arrive at rest", () => {
    expect(risen(0)).toBe(0);
    expect(risen(1)).toBe(1);
    expect(risen(0.1)).toBeGreaterThan(0.1);
    expect(risen(1) - risen(0.9)).toBeLessThan(0.02);
  });

  it.each([false, true])("has every drop rise from the pool to the roof (phone: %s)", (phone) => {
    const s = scene(phone);
    const at = placeOf(s);
    expect(at.sources).toHaveLength(MOST_DROPS);
    for (const d of at.sources) {
      expect(d.water).toBeGreaterThan(at.water);
      expect(d.roof).toBeLessThan(d.water - 40);
      expect(d.x).toBeGreaterThan(0);
      expect(d.x).toBeLessThan(s.width);
    }
    expect(at.water).toBeGreaterThan(s.ink.top + s.ink.height);
  });
});
