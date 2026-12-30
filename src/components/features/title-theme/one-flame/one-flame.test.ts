import { describe, expect, it } from "vitest";
import type { SurfaceScene } from "../kit/surface";
import { createHover, Flame } from "./breath";
import { candleOf } from "./one-flame";

const scene = (over: Partial<SurfaceScene>) => ({ texts: [], ...over }) as SurfaceScene;
const run = (f: Flame, seconds: number, from = 0) => {
  let moving = true;
  for (let t = from; t < from + seconds; t += 1 / 60) moving = f.step(1 / 60, t, createHover());
  return moving;
};

describe("candleOf", () => {
  it("stands between the title and his face", () => {
    const c = candleOf(scene({ width: 1440, height: 540, phone: false, ink: { left: 48, top: 158, width: 500, height: 143 }, texts: [{ left: 62, top: 330, width: 518, height: 40 }], people: [{ x: 785, y: 90 }, { x: 1440, y: 540 }] }));
    expect(c.over).toBe(false);
    expect(c.x).toBeGreaterThan(620);
    expect(c.x).toBeLessThan(745);
  });

  it("goes to the other side when the title stands on the picture, and beside the title on a phone", () => {
    const ink = { left: 32, top: 230, width: 500, height: 143 };
    expect(candleOf(scene({ width: 820, height: 708, phone: false, ink, people: [{ x: 0, y: 0 }] })).x).toBeGreaterThan(700);
    const phone = candleOf(scene({ width: 390, height: 460, phone: true, ink: { left: 65, top: 187, width: 260, height: 74 }, texts: [{ left: 16, top: 270, width: 340, height: 40 }], people: [{ x: 130, y: 0 }] }));
    expect(phone.x + 27 * phone.size).toBeLessThan(65);
    expect(phone.foot).toBeLessThan(270);
  });
});

describe("Flame", () => {
  it("leans away from a fast hand, also one far off, and comes to rest", () => {
    const f = new Flame(660, 190, 1);
    f.pass(110, 200, 900, 2400);
    run(f, 0.12);
    expect(f.lean.x).toBeGreaterThan(0.2);
    expect(f.glow()).toBeLessThan(0.98);
    expect(run(f, 9, 0.12)).toBe(false);
    expect(Math.abs(f.lean.x)).toBeLessThan(0.02);
  });

  it("gives more light behind a quiet hand", () => {
    const f = new Flame(660, 190, 1);
    f.pass(600, 200, 40, 60);
    run(f, 4);
    expect(f.glow()).toBeGreaterThan(1.3);
  });

  it("goes out and comes back", () => {
    const f = new Flame(660, 190, 1);
    f.out();
    run(f, 1);
    expect(f.glow()).toBe(0);
    expect(f.ember).toBeGreaterThan(0);
    f.light();
    run(f, 2, 1);
    expect(f.glow()).toBeGreaterThan(0.8);
  });
});
