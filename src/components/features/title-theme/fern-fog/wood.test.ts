import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface/measure";
import { growthOf, MOST_TRUNKS, placeWood } from "./layout";
import { along, HAZE_H, HAZE_W, Wood, type WayPoint } from "./wood";

const scene = {
  width: 1440, height: 540, phone: false, people: [], texts: [], corner: { x: 0, y: 0 },
  ink: { left: 48, top: 144, width: 370, height: 180 }, still: { left: 480, top: 0, width: 960, height: 540 },
} as unknown as SurfaceScene;
const grown = () => {
  const wood = new Wood(placeWood(scene), createRng(3));
  wood.step(0, 0);
  return wood;
};
const run = (wood: Wood, from: number, seconds: number) => {
  let moving = true;
  for (let t = from; t < from + seconds; t += 1 / 30) moving = wood.step(1 / 30, t);
  return moving;
};
const parted = (wood: Wood, x: number, y: number) => {
  const { area } = wood.s;
  return wood.haze[Math.floor(((y - area.top) / area.height) * HAZE_H) * HAZE_W + Math.floor(((x - area.left) / area.width) * HAZE_W)];
};

describe("fern-fog", () => {
  it("stands the trunks near to far, all of them left of the still's own trees", () => {
    const s = placeWood(scene);
    expect(s.trunks.length).toBeLessThanOrEqual(MOST_TRUNKS);
    expect(s.trunks.map((t) => t.d)).toEqual([...s.trunks.map((t) => t.d)].sort((a, b) => a - b));
    expect(Math.max(...s.trunks.map((t) => t.x))).toBeLessThan(s.end);
    expect(growthOf(s).length).toBeLessThanOrEqual(260);
  });

  it("parts the mist where a hand goes, and it closes again", () => {
    const wood = grown();
    wood.stroke({ from: { x: 200, y: 300 }, to: { x: 360, y: 300 }, speed: 1500, way: 160 });
    expect(parted(wood, 280, 300)).toBeGreaterThan(0.9);
    expect(parted(wood, 280, 120)).toBe(0);
    expect(run(wood, 0, 12)).toBe(false);
    expect(parted(wood, 280, 300)).toBe(0);
  });

  it("goes through twice, throws the ferns down and is quiet afterwards", () => {
    const wood = grown();
    wood.click(3, 300, 300);
    let [passes, was, thrown] = [0, false, 0];
    for (let t = 0; t < 5; t += 1 / 60) {
      wood.step(1 / 60, t);
      if (wood.pass && !was) passes++;
      was = !!wood.pass;
      thrown = Math.max(thrown, ...wood.fronds.map((f) => Math.abs(f.bend)));
    }
    expect(passes).toBe(2);
    expect(thrown).toBeGreaterThan(0.9);
    expect(run(wood, 5, 20)).toBe(false);
    expect(wood.pass).toBeNull();
  });

  it("follows its way through every point", () => {
    const way: WayPoint[] = [[0, 0, 9], [10, 5, 4], [30, 0, 1]];
    expect(along(way, 0)).toEqual([0, 0, 9]);
    expect(along(way, 0.5)).toEqual([10, 5, 4]);
    expect(along(way, 1)).toEqual([30, 0, 1]);
  });
});
