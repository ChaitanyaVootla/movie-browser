import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface";
import { standing } from "./black-glass";
import { crackOf, openOf, starOf } from "./cracks";
import { MOST_PIECES } from "./glass.glsl";

const hero = (width: number, still: number, inkWidth = 446): SurfaceScene => ({
  width, height: (still * 9) / 16, phone: false, ink: { left: 48, top: 144, width: inkWidth, height: 180 }, texts: [], people: [], corner: { x: 0, y: 0 },
  still: { left: width - still, top: 0, width: still, height: (still * 9) / 16 },
});

describe("the cracks", () => {
  it("open from their beginning, piece after piece", () => {
    const crack = crackOf(standing(hero(1440, 960)));
    const [first, second] = crack.pieces;
    expect(openOf(first, first.to / 2)).toBeCloseTo(0.5);
    expect(openOf(second, first.to / 2)).toBe(0);
    expect(crack.pieces.every((p) => openOf(p, crack.long) === 1)).toBe(true);
  });

  it("never run back over the letters, wherever the picture begins", () => {
    for (const s of [hero(1024, 819), hero(1180, 900), hero(1440, 960), hero(1920, 1152, 520)]) {
      const upper = standing(s).filter((p) => p.seed < 4);
      for (const p of upper) expect(p.b.x).toBeLessThan(p.a.x);
    }
  });

  it("leave room in the shader for the old ones and two blows", () => {
    for (let seed = 0; seed < 30; seed++) {
      const rng = createRng(seed);
      const at = { x: 600, y: 200 };
      expect(standing(hero(1440, 960)).length + starOf(at, 190, 9, 7, rng).pieces.length + starOf(at, 190, 8, 7, rng).pieces.length).toBeLessThanOrEqual(MOST_PIECES);
    }
  });
});
