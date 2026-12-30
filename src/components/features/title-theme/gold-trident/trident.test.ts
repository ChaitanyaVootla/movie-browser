import { describe, expect, it } from "vitest";
import { Air, Pearls } from "./air";
import { HIT, Pose, thrust, turnOf, type Seat } from "./motion";
import { CORNER, readyShape, seats, shapeNow, TIPS } from "./shape";
import { ribbon, rounded, THREAD, Wake, windAt } from "./threads";

const seat: Seat = { x: 520, y: 200, unit: 256, lean: 0.74, tip: 0.44, turn: 0.42, eye: [450, 240, 1080], swing: [0.34, 0.42], upright: [298, 240, 0.9] };
const random = () => {
  let n = 7;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
};

describe("the trident's shape", () => {
  // Begun in slices, as the page does, then asked for before it is done.
  const slices = readyShape();
  for (let i = 0; i < 5; i++) slices.next();
  const shape = shapeNow();
  it("can be made in slices and finished at once", () => expect(slices.next().done).toBe(true));
  it("is a sound mesh with unit normals and a reasonable size", () => {
    const n = shape.points.length / CORNER;
    expect(n).toBeLessThan(60000);
    expect(Math.max(...shape.order.subarray(0, 60000))).toBeLessThan(n);
    for (let i = 0; i < n; i += 37) {
      const o = i * CORNER;
      expect([...shape.points.subarray(o, o + CORNER)].every(Number.isFinite)).toBe(true);
      expect(Math.hypot(shape.points[o + 3], shape.points[o + 4], shape.points[o + 5])).toBeCloseTo(1, 3);
    }
  });
  it("has its three points where the wakes begin", () => {
    for (const tip of TIPS) {
      let near = 9;
      for (let o = 0; o < shape.points.length; o += CORNER) near = Math.min(near, Math.hypot(shape.points[o] - tip[0], shape.points[o + 1] - tip[1], shape.points[o + 2] - tip[2]));
      expect(near).toBeLessThan(0.02);
    }
  });
  it("finds seats for bubbles on the skin", () => expect(seats(shape, 30, random()).some((v) => v !== 0)).toBe(true));
});

describe("how it moves", () => {
  it("keeps right angles while it turns", () => {
    const t = turnOf(0.7, 0.4, 1.1);
    for (const [a, b] of [[0, 3], [0, 6], [3, 6]]) expect(t[a] * t[b] + t[a + 1] * t[b + 1] + t[a + 2] * t[b + 2]).toBeCloseTo(0, 6);
  });
  it("turns its points to the hand, never past its reach, and comes to rest", () => {
    const pose = new Pose(seat);
    pose.aim(1200, 100, 1);
    expect(pose.goal.lean).toBeGreaterThanOrEqual(-seat.swing[1]);
    const before = pose.at([0, 1, 0])[0];
    for (let i = 0; i < 60; i++) pose.step(1 / 60);
    expect(pose.at([0, 1, 0])[0]).toBeGreaterThan(before + 30);
    pose.rest();
    let steps = 0;
    while (pose.step(1 / 60) && steps < 900) steps++;
    expect(steps).toBeLessThan(600);
  });
  it("draws back before it thrusts and ends where it began", () => {
    expect(thrust(0.1)).toBeLessThan(-0.2);
    expect(thrust(HIT)).toBeGreaterThan(0.1);
    expect(thrust(1)).toBe(0);
  });
});

describe("the water round it", () => {
  it("lays two corners for each joint and rounds a cornered way", () => {
    const joints = [0, 1, 2].map((i) => ({ x: i * 10, y: i === 1 ? 10 : 0, z: 0, wide: 2, much: 1 }));
    expect(ribbon(new Float32Array(6 * THREAD), 0, joints, 0, 0.5)).toBe(6);
    expect(rounded(joints, 4)).toHaveLength(9);
  });
  it("forgets a wake", () => {
    const wake = new Wake();
    wake.step(0.016, [0, 0, 0], 500, 1);
    let there = true;
    for (let i = 0; i < 300 && there; i++) there = wake.step(1 / 60, [0, 0, 0], 0, 1);
    expect(there).toBe(false);
  });
  it("winds round the shaft, not through it", () => {
    for (let k = 0; k <= 1; k += 0.1) expect(Math.hypot(windAt(2, k, 3, 0)[0], windAt(2, k, 3, 0)[2])).toBeGreaterThan(0.1);
  });
  it("lets bubbles rise and end, and grows them again on the metal", () => {
    const air = new Air(random());
    air.burst({ n: 5, x: 0, y: 500, z: 0, wide: 4, speed: 50, angle: 0, spread: 1, size: [1, 4] });
    air.step(0.3);
    air.step(0.3);
    expect(air.list[0].y).toBeLessThan(500);
    for (let i = 0; i < 300; i++) air.step(1 / 60);
    expect(air.list).toHaveLength(0);
    const pearls = new Pearls(20, random());
    pearls.shake(1, () => undefined);
    expect(pearls.step(0.1)).toBe(true);
    for (let i = 0; i < 400; i++) pearls.step(1 / 60);
    expect(pearls.step(0.1)).toBe(false);
  });
});
