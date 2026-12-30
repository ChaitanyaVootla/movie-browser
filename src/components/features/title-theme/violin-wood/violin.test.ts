import { describe, expect, it } from "vitest";
import { createRng } from "../kit/rng";
import { Flies } from "./flies";
import { alongTo, heBeside, NUT, poseOf, stringAt } from "./pose";

const view = { pitch: 45, yaw: 6, far: 172, lens: 560, at: [659, 217], eye: [230, 289] } as const;

describe("violin", () => {
  it("shows the bridge where it was asked for, and looks back along the same way", () => {
    const pose = poseOf(view);
    const [x, y, d] = pose.see([0, 0, 0]);
    expect([x, y, d]).toEqual([expect.closeTo(659), expect.closeTo(217), expect.closeTo(172)]);
    const p = [-60, 30, 12] as const;
    const [px, py, far] = pose.see(p);
    const at = [0, 1, 2].map((k) => pose.from[k] + far * (pose.away[k] + (pose.right[k] * (px - view.eye[0])) / view.lens - (pose.up[k] * (py - view.eye[1])) / view.lens));
    at.forEach((v, k) => expect(v).toBeCloseTo(p[k]));
  });

  it("finds where a string leaves the page", () => {
    const pose = poseOf(view);
    const p = alongTo(pose, 0, -40);
    expect(p[0]).toBeGreaterThan(NUT);
    expect(pose.see(p)[0]).toBeCloseTo(-40, 0);
    expect(stringAt(1, 0)[2]).toBeGreaterThan(stringAt(1, -57)[2]);
  });

  it("keeps him out of the title's way on a desktop and on a tablet", () => {
    for (const [width, w] of [[1440, 1034], [820, 1080]]) {
      const m = heBeside({ width, height: 580 }, { left: width - w, top: 0, width: w, height: w * 0.5625 }, 547);
      expect(m.left + 0.37 * w * m.scale).toBeGreaterThan(555);
    }
  });

  it("lets the flies turn for a while and sit down where they sat", () => {
    const flies = new Flies(createRng(3), 20, [{ x: 100, y: 90, turn: 0 }, { x: 300, y: 60, turn: 1 }], { x: 200, y: 100, wide: 150, high: 60 });
    expect(flies.step(0.02)).toBe(false);
    flies.perfect(2);
    for (let i = 0; i < 60; i++) flies.step(1 / 60);
    expect(flies.list.every((f) => f.air)).toBe(true);
    for (let i = 0; i < 60 * 8; i++) flies.step(1 / 60);
    expect(flies.step(0.02)).toBe(false);
    expect(flies.list[0]).toMatchObject({ x: 100, y: 90, air: false });
  });
});
