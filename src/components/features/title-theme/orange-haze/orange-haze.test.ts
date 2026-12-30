import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { plainOf } from "./orange-haze";

/** A hero with the still at the right, as the page lays it out. */
const hero = (width: number, height: number, still: number, ink: SurfaceScene["ink"], phone = false): SurfaceScene => ({
  width, height, phone, ink, texts: [], people: [], corner: { x: 0, y: 0 },
  still: { left: width - still, top: 0, width: still, height: (still * 9) / 16 },
});

describe("where the dune and the giants stand", () => {
  it("leaves the man alone on a wide screen", () => {
    const p = plainOf(hero(1440, 540, 960, { left: 48, top: 221, width: 500, height: 80 }));
    expect(p.tight).toBe(false);
    expect(p.end).toBeGreaterThan(1440);
    expect(p.crest).toBeGreaterThan(301);
  });
  it("ends the dune before a man who is close to the title", () => {
    const s = hero(1024, 461, 819, { left: 48, top: 143, width: 500, height: 80 });
    const p = plainOf(s);
    expect(p.tight).toBe(false);
    expect(p.end).toBeLessThan(s.still.left + 0.479 * s.still.width);
    expect(p.end).toBeGreaterThan(s.ink.left + s.ink.width);
  });
  it("lets him stand on it where the title runs over him, and never on a phone", () => {
    const over = hero(820, 708, 1259, { left: 33, top: 405, width: 500, height: 80 });
    expect(plainOf(over).tight).toBe(true);
    expect(plainOf({ ...over, phone: true }).tight).toBe(false);
  });
});
