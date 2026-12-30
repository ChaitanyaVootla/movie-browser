import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface";
import { OUTLINE } from "./hilt";
import { Staff, staffOf, WHEEL } from "./staff";

const SCENE: SurfaceScene = {
  width: 1440, height: 540, phone: false, ink: { left: 48, top: 121, width: 330, height: 180 }, texts: [{ left: 62, top: 336, width: 547, height: 40 }],
  still: { left: 480, top: 0, width: 960, height: 540 }, people: [], corner: { x: 0, y: 0 },
};
const make = () => new Staff(staffOf(SCENE), createRng(3));
const run = (p: Staff, seconds: number, each?: () => void) => {
  let moving = true;
  for (let t = 0; t < seconds; t += 1 / 60) {
    moving = p.step(1 / 60);
    each?.();
  }
  return moving;
};
const onMan = (p: Staff) => ([1, -1] as const).some((e) => [p.mouth(e), p.shown(e)].some(([x, y]) => y > 0 && Math.hypot(...p.scene.free(x, y).map((v, i) => v - [x, y][i])) > 12));

describe("the staff", () => {
  it("is the same on both ends", () => {
    OUTLINE.forEach(([y, r], i) => {
      const [z, q] = OUTLINE[OUTLINE.length - 1 - i];
      expect(y + z).toBeCloseTo(1, 6);
      expect(q).toBeCloseTo(r, 6);
    });
  });

  it("hangs between the hero's edge and the man, over the title, and stands still", () => {
    const p = make();
    for (const e of [1, -1] as const) {
      const [x, y] = p.tip(e);
      expect(x).toBeGreaterThan(20);
      expect(y).toBeLessThan(SCENE.ink.top);
    }
    expect(onMan(p)).toBe(false);
    expect(run(p, 1)).toBe(false);
  });

  it("leads its nearer end along a quick stroke of two events, cuts, and comes home", () => {
    const p = make();
    p.stroke(90, 60, 600, 320);
    run(p, 0.9);
    const line = p.marks.cuts.flatMap((c) => c.points);
    expect(Math.min(...line.map((q) => q.x))).toBeLessThan(170);
    expect(Math.max(...line.map((q) => q.x))).toBeGreaterThan(540);
    expect(run(p, 9)).toBe(false);
    expect(p.pose.x).toBeCloseTo(p.scene.rest.x, 0);
  });

  it("strikes where one clicks, also three quick clicks on one spot, and never lies on the man", () => {
    const p = make();
    let man = false;
    const look = () => (man ||= onMan(p));
    for (const go of [1, 2] as const) {
      p.click(go, 520, 250);
      run(p, 0.55, look);
      const near = Math.min(...p.marks.cuts.flatMap((c) => c.points.map((q) => Math.hypot(q.x - 520, q.y - 250))));
      expect(near).toBeLessThan(40);
    }
    p.click(3, 520, 250);
    expect(p.act).toBe("wheel");
    run(p, 1, look);
    expect(p.whirl).toBeGreaterThan(0.9);
    p.click(1, 520, 250);
    expect(p.act).toBe("wheel");
    run(p, WHEEL.end, look);
    expect(p.act).toBe("rest");
    expect(p.whirl).toBe(0);
    expect(run(p, 8, look)).toBe(false);
    expect(man).toBe(false);
  });
});
