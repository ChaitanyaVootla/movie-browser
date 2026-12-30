import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { PLANTS } from "./garden";
import { GLOW_TIDE, plantsOf } from "./glow-tide";
import { RINGS } from "./material";
import { Rings, Swell } from "./swell";

const run = (move: { step(dt: number): boolean }, seconds: number) => {
  let moves = true;
  for (let t = 0; t < seconds && moves; t += 1 / 60) moves = move.step(1 / 60);
  return moves;
};

describe("the night sea", () => {
  it("rolls whole waves and rests in the picture it started from", () => {
    const sea = new Swell();
    sea.roll(1, false);
    run(sea, 1);
    expect(sea.at).toBeGreaterThan(0.3);
    sea.roll(1, true);
    expect(run(sea, 20)).toBe(false);
    expect([sea.at, sea.surge]).toEqual([0, 0]);
  });

  it("does not pile up when somebody keeps clicking", () => {
    const sea = new Swell();
    for (let i = 0; i < 30; i++) sea.roll(1, true);
    expect(run(sea, 16)).toBe(false);
  });

  it("keeps a fixed number of rings, which grow and go out", () => {
    const rings = new Rings();
    for (let i = 0; i < RINGS + 3; i++) rings.send(i, 3, 1);
    rings.step(0.5);
    const early = rings.values();
    rings.step(1);
    const late = rings.values();
    expect(late).toHaveLength(RINGS * 4);
    expect(late[2]).toBeGreaterThan(early[2]);
    expect(late[3]).toBeLessThan(early[3]);
    expect(rings.step(2)).toBe(false);
  });
});

describe("the plants near us", () => {
  const still = { left: 480, top: 0, width: 960, height: 545 };
  const scene = (more: Partial<SurfaceScene> = {}): SurfaceScene => ({
    width: 1440, height: 545, phone: false, still, corner: { x: 0, y: 0 },
    ink: { left: 48, top: 166, width: 499, height: 158 },
    texts: [{ left: 62, top: 356, width: 516, height: 22 }, { left: 48, top: 422, width: 314, height: 32 }, { left: 48, top: 466, width: 222, height: 42 }],
    people: GLOW_TIDE.people.map(([u, v]) => ({ x: still.left + u * still.width, y: still.top + v * still.height })),
    ...more,
  });

  it("are four, each clear of the title, the texts and the face", () => {
    const s = scene();
    const plants = plantsOf(s);
    expect(plants).toHaveLength(PLANTS);
    for (const p of plants) {
      expect(p).not.toBeNull();
      if (!p) continue;
      for (const t of [s.ink, ...s.texts]) {
        const beside = p.x - p.size * p.reach[0] > t.left + t.width || p.x + p.size * p.reach[1] < t.left;
        expect(beside || p.y - p.size > t.top + t.height || p.y < t.top).toBe(true);
      }
      expect(p.x + p.size * p.reach[1]).toBeLessThan(1000);
    }
  });

  it("stay away where the texts take all the water", () => {
    expect(plantsOf(scene({ phone: true, width: 390 }))).toEqual(Array(PLANTS).fill(null));
    expect(plantsOf(scene({ still: { left: 0, top: 0, width: 820, height: 545 }, people: scene().people.map((p) => ({ x: p.x - 480, y: p.y })) })).filter(Boolean).length).toBeLessThan(3);
  });
});
