import { describe, expect, it } from "vitest";
import { createRng } from "../kit";
import { splash, stepBits, type Bit } from "./fx";
import { parseRepulsorParams, REPULSOR_DEFAULTS } from "./params";
import { makeStones } from "./rubble";
import { bounce, BURN, CHARGE, createStand, fire, onFace, poseOf, stepStand } from "./stand";

function run(near = 0, shoot = true) {
  const s = createStand();
  if (shoot) expect(fire(s, { x: -1, y: 0.2 }, { x: 0.2, y: -0.2 })).toBe(true);
  let hitAt = -1;
  let back = 0;
  let left = 0;
  let t = 0;
  for (; t < 14; t += 1 / 60) {
    const r = stepStand(s, 1 / 60, near);
    if (r.hit) hitAt = t;
    back = Math.min(back, s.pitch.x);
    left = Math.min(left, s.slide.x);
    if (!r.moving && s.t < 0) break;
  }
  return { s, hitAt, back, left, t };
}

describe("repulsor shield", () => {
  it("charges, is driven back by the beam, and stands again exactly as before", () => {
    const before = poseOf(createStand());
    const { s, hitAt, back, left, t } = run();
    expect(hitAt).toBeGreaterThan(CHARGE - 0.05);
    expect(back).toBeLessThan(-0.2);
    expect(left).toBeLessThan(-0.05);
    expect(t).toBeLessThan(10);
    expect(poseOf(s)).toEqual(before);
    expect(s.beam).toBe(0);
  });
  it("does not fire again while the beam is on", () => {
    const s = createStand();
    fire(s, { x: -1, y: 0 }, { x: 0, y: 0 });
    for (let t = 0; t < CHARGE + BURN / 2; t += 1 / 60) stepStand(s, 1 / 60, 0);
    expect(s.beam).toBeGreaterThan(0.5);
    expect(fire(s, { x: 1, y: 0 }, { x: 0, y: 0 })).toBe(false);
  });
  it("gathers the charge near the pointer and sleeps once it holds", () => {
    const { s, t } = run(1, false);
    expect(s.charge).toBeGreaterThan(0.95);
    expect(t).toBeLessThan(3);
  });
  it("stands on its rim however it leans", () => {
    const s = createStand();
    for (const pitch of [0, -0.3, -0.7]) {
      s.pitch.x = pitch;
      const { m, y } = poseOf(s);
      const low = Math.min(...Array.from({ length: 360 }, (_, i) => m[3] * Math.cos(i / 57.3) + m[4] * Math.sin(i / 57.3)));
      expect(y + low).toBeCloseTo(0, 2);
    }
  });
  it("finds the struck point on the dish, and nothing beside it", () => {
    const { m } = poseOf(createStand());
    const at = onFace(m, 0.3, -0.2);
    expect(at).not.toBeNull();
    if (!at) return;
    expect(m[0] * at[0] + m[1] * at[1] + m[2] * at[2]).toBeCloseTo(0.3, 1);
    expect(m[3] * at[0] + m[4] * at[1] + m[5] * at[2]).toBeCloseTo(-0.2, 1);
    expect(onFace(m, 1.6, 0)).toBeNull();
  });
  it("throws the light back off the face, a unit vector", () => {
    const { m } = poseOf(createStand());
    const right = bounce(m, [0.6, 0, 0.1], { x: -1, y: 0 });
    const left = bounce(m, [-0.6, 0, 0.1], { x: -1, y: 0 });
    expect(Math.hypot(right.x, right.y)).toBeCloseTo(1);
    expect(right.x).toBeGreaterThan(left.x);
  });
  it("sparks fall, bounce on the floor and die", () => {
    const bits: Bit[] = [];
    splash(bits, createRng(5), { x: 0, y: 0 }, { x: 1, y: 0 }, 60, 70);
    expect(bits).toHaveLength(60);
    let steps = 0;
    while (stepBits(bits, 1 / 60, 70, 60) && steps < 300) {
      steps++;
      for (const b of bits) expect(b.y).toBeLessThanOrEqual(60);
    }
    expect(bits).toHaveLength(0);
  });
  it("stones lie inside their strip, back to front", () => {
    const stones = makeStones(createRng(1));
    expect(stones.every((s) => s.x > 0 && s.x < 1)).toBe(true);
    expect(stones.every((s, i) => !i || s.z >= stones[i - 1].z)).toBe(true);
  });
  it("params fall back to the defaults", () => {
    expect(parseRepulsorParams({ size: "big", tick: 9 })).toEqual({ ...REPULSOR_DEFAULTS, tick: 9 });
  });
});
