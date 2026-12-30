import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { networkOf } from "./light-nerves";
import { grown } from "./nerves";
import { MOST_THREADS } from "./nerves.glsl";

const hero = (width: number, height: number, still: number, ink: SurfaceScene["ink"], phone = false): SurfaceScene => ({
  width, height, phone, ink, texts: [], people: [], corner: { x: 0, y: 0 },
  still: { left: width - still, top: 0, width: still, height: (still * 9) / 16 },
});
const HEROES = [
  hero(1440, 540, 960, { left: 48, top: 121, width: 350, height: 180 }),
  hero(1024, 461, 819, { left: 48, top: 80, width: 350, height: 180 }),
  hero(820, 708, 1259, { left: 33, top: 350, width: 350, height: 180 }),
  hero(1920, 648, 1152, { left: 48, top: 230, width: 400, height: 205 }),
  hero(390, 480, 390, { left: 107, top: 190, width: 176, height: 90 }, true),
];

describe("the threads between her and the title", () => {
  it("leave room for what the hand grows", () => {
    for (const s of HEROES) expect(MOST_THREADS - networkOf(s).threads.length).toBeGreaterThanOrEqual(18);
  });

  it("are the same on every visit, and none is without length", () => {
    for (const s of HEROES) {
      const { threads } = networkOf(s);
      expect(networkOf(s).threads).toEqual(threads);
      for (const t of threads) expect(Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y)).toBeGreaterThan(4);
    }
  });

  it("grow from their root and thin out as they go", () => {
    const [t] = networkOf(HEROES[0]).threads;
    expect(grown(t, 0).b).toEqual(t.a);
    expect(grown(t, 1).b.x).toBeCloseTo(t.b.x, 6);
    expect(grown(t, 1, 0.5).wa).toBeCloseTo(t.wa / 2, 6);
  });
});
