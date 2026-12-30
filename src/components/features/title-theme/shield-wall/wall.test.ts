import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import { MOST_SHIELDS } from "./shaders";
import { FLIGHT, isLow, standBehind, standUp, Wall, wallEdge } from "./wall";

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
const desk = { width: 1440, height: 540, phone: false, ink: box(48, 121, 403, 180), still: box(514, 0, 926, 540), texts: [], people: [{ x: 870, y: 220 }] } as unknown as SurfaceScene;
const run = (w: Wall, seconds: number) => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) moving = w.step(1 / 60);
  return moving;
};

describe("shield wall", () => {
  it("stands locked, is pushed, and locks again exactly where it stood", () => {
    const w = new Wall(standUp(desk), createRng(3));
    expect(w.step(1 / 60)).toBe(false);
    w.push(300, 200, 4, 120, 40);
    expect(run(w, 0.2)).toBe(true);
    expect(run(w, 5)).toBe(false);
    for (const s of w.shields) expect([s.x, s.y, s.lean, s.nod]).toEqual([0, 0, 0, 0]);
  });

  it("an arrow sticks where it was shot and goes with its shield", () => {
    const w = new Wall(standUp(desk), createRng(3));
    w.shoot(260, 90);
    run(w, FLIGHT + 4);
    const [a] = w.arrows;
    const [x, y] = w.point(a.on, a.u, a.v);
    expect(Math.hypot(x - 260, y - 90)).toBeLessThan(1);
    w.shields[a.on].x = 40;
    expect(w.point(a.on, a.u, a.v)[0]).toBeCloseTo(x + 40);
  });

  it("ends before the man, and keeps below the faces where the title stands on him", () => {
    expect(isLow(desk)).toBe(false);
    expect(wallEdge(desk)).toBeLessThan(870);
    const narrow = { ...desk, width: 820, still: box(0, 0, 820, 540), people: [{ x: 316, y: 220 }] } as SurfaceScene;
    expect(isLow(narrow)).toBe(true);
    for (const s of standUp(narrow)) expect(s.home.y - s.r).toBeGreaterThan(540 * 0.38);
  });

  it("on wide pages two more stand further back and reach the first shield of the still, and only there", () => {
    const at1440 = { ...desk, still: box(480, 0, 960, 540) } as SurfaceScene;
    expect(standBehind(at1440)).toEqual([]);
    const wide = { ...desk, width: 1920, height: 564, still: box(917, 0, 1003, 564), people: [{ x: 1300, y: 220 }] } as unknown as SurfaceScene;
    const [far, near] = standBehind(wide);
    expect(far.home.x - far.r).toBeLessThan(wallEdge(wide));
    expect(near.home.x - near.r).toBeLessThan(far.home.x + far.r);
    expect(near.home.x + near.r).toBeCloseTo(917 + 100.3);
    const all = standUp(wide);
    expect(all.length).toBeLessThanOrEqual(MOST_SHIELDS);
    // The title's own one stays the foremost.
    expect(all[all.length - 1].first).toBe(true);
    expect(all.filter((s) => s.first).length).toBe(1);
  });
});
