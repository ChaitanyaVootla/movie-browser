import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import type { SurfaceScene } from "../kit/surface";
import { posesOf, seen, theyBeside } from "./steel-wing";
import { FEATHER, mixPose, Row, Wing } from "./wing";

const desk: SurfaceScene = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 122, width: 367, height: 180 }, texts: [],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 },
};
const wingOf = () => {
  const { poses, size } = posesOf(desk);
  return new Wing(poses, size, createRng(7));
};
const rest = (w: Wing) => {
  for (let i = 0; i < 900; i++) if (!w.step(1 / 60)) return i;
  return -1;
};

describe("the steel wing", () => {
  it("comes to rest after every pose and stays finite", () => {
    const w = wingOf();
    for (const to of [w.poses.full, w.poses.shield, w.poses.drawn, w.poses.rest]) {
      w.pose = mixPose(w.pose, to, 1);
      w.ruffle(-1, 1, 3, 9);
      expect(rest(w)).toBeGreaterThan(0);
      expect(w.data.every(Number.isFinite)).toBe(true);
    }
  });

  it("covers the title when it is shut, before the letters", () => {
    const w = wingOf();
    w.pose = w.poses.shield;
    rest(w);
    const see = seen(desk.width, desk.height);
    for (let x = desk.ink.left; x <= desk.ink.left + desk.ink.width; x += 40) for (const y of [150, 210, 280]) expect(w.under(x, y, see)).toBeGreaterThanOrEqual(0);
    w.feathers.forEach((f, i) => f.row === Row.long && f.along <= 1 && expect(w.data[i * FEATHER + 2]).toBeGreaterThan(44));
  });

  it("gives the push of a hand to the neighbours and swings back", () => {
    const w = wingOf();
    rest(w);
    w.push(5, 3, 8);
    w.step(1 / 60);
    expect(w.feathers[5].up).toBeGreaterThan(w.feathers[6].up);
    expect(w.feathers[6].up).toBeGreaterThan(0);
    rest(w);
    expect(Math.abs(w.feathers[5].up)).toBeLessThan(0.01);
  });

  it("moves the still only where the title would stand on a face", () => {
    expect(theyBeside({ width: 1440, height: 540 }, { left: 480, top: 0, width: 960, height: 540 }, 415).left).toBe(480);
    const m = theyBeside({ width: 820, height: 660 }, { left: -353, top: 0, width: 1173, height: 660 }, 359);
    expect(m.left).toBeLessThanOrEqual(0);
    expect(m.left + 1173).toBeGreaterThanOrEqual(820);
  });
});
