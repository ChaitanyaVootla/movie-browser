import { describe, expect, it } from "vitest";
import { ASPECT, beadsOf, boundsOf, COUNT, createRing, looseLoop, nearest, nudge, stepRing } from "./ring";
import { bakeGrains, GRAIN_FLOATS, gallop, JOINTS } from "./cat";

const gaps = (pts: readonly { x: number; y: number }[]) => pts.map((p, i) => Math.hypot(p.x - pts[(i + 1) % pts.length].x, p.y - pts[(i + 1) % pts.length].y));

describe("the bracelet", () => {
  it("is a closed loop of beads that touch", () => {
    const loop = looseLoop();
    expect(loop).toHaveLength(COUNT);
    for (const gap of gaps(loop)) expect(Math.abs(gap - 2)).toBeLessThan(0.08);
  });
  it("stands on its floor, at the asked place and height", () => {
    const box = boundsOf(beadsOf(createRing(480, 300, 162)));
    expect(box.left).toBeCloseTo(480);
    expect(box.top + box.height).toBeCloseTo(300);
    expect(box.height).toBeCloseTo(162);
    expect(box.width / box.height).toBeCloseTo(ASPECT);
  });
  it("shows as an open ring: near beads larger and lower than far ones", () => {
    const beads = beadsOf(createRing(0, 200, 160)).sort((a, b) => a.z - b.z);
    const [far, close] = [beads[0], beads[COUNT - 1]];
    expect(close.r).toBeGreaterThan(far.r * 1.15);
    expect(close.y).toBeGreaterThan(far.y + 80);
    expect(close.near).toBeGreaterThan(far.near);
  });
  it("rocks when pushed, never far, and settles where it was", () => {
    const ring = createRing(0, 200, 160);
    const rest = beadsOf(ring);
    for (let i = 0; i < 20; i++) nudge(ring, 5, 5);
    let moved = 0;
    let speed = 1;
    for (let i = 0; i < 400; i++) {
      speed = stepRing(ring, 1 / 60);
      beadsOf(ring).forEach((b, k) => (moved = Math.max(moved, Math.hypot(b.x - rest[k].x, b.y - rest[k].y))));
    }
    expect(moved).toBeGreaterThan(2);
    expect(moved).toBeLessThan(30);
    expect(speed).toBeLessThan(0.012);
    beadsOf(ring).forEach((b, k) => expect(Math.hypot(b.x - rest[k].x, b.y - rest[k].y)).toBeLessThan(0.5));
  });
  it("finds the bead nearest a point", () => {
    const beads = beadsOf(createRing(0, 200, 160));
    expect(nearest(beads, beads[4].x + 1, beads[4].y - 1).i).toBe(4);
  });
});

describe("the sand cat", () => {
  it("gallops in a loop and keeps its grains on real bones", () => {
    const [a, b] = [gallop(0.7), gallop(0.7 + Math.PI * 2)];
    expect(a).toHaveLength(JOINTS);
    a.forEach((joint, i) => joint.forEach((v, k) => expect(v).toBeCloseTo(b[i][k], 4)));
    const grains = bakeGrains(200, () => 0.5);
    for (let i = 0; i < 200; i++) {
      expect(grains[i * GRAIN_FLOATS]).toBeLessThan(JOINTS);
      expect(grains[i * GRAIN_FLOATS + 1]).toBeLessThan(JOINTS);
    }
  });
});
