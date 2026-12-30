import { describe, expect, it } from "vitest";
import { arcOf, createUmbrella, OPEN_AT, REST_LEAN, REST_SPIN, shelter, snap, stepUmbrella } from "./motion";
import { parseUmbrellaParams, UMBRELLA_DEFAULTS } from "./params";
import { FOOT, fromFoot, ribPoint } from "./shape";
import { stepDrops, type Drop } from "./water";

describe("umbrella", () => {
  it("snaps shut, bursts open once, spins and comes to rest the way it stood", () => {
    const u = createUmbrella();
    expect(snap(u)).toBe(true);
    expect(snap(u)).toBe(false);
    let bursts = 0;
    let shutBefore = 0;
    let moving = true;
    for (let i = 0; i < 60 * 14 && moving; i++) {
      moving = stepUmbrella(u, 1 / 60);
      if (u.burst) bursts++;
      if (!bursts) shutBefore = Math.max(shutBefore, u.shut.x);
    }
    expect(OPEN_AT).toBeLessThan(1);
    expect(bursts).toBe(1);
    expect(shutBefore).toBeGreaterThan(0.9);
    expect(moving).toBe(false);
    expect(u.spin).toBe(REST_SPIN);
    expect(Math.abs(u.shut.x)).toBeLessThan(0.01);
    expect(u.lean.x).toBeCloseTo(REST_LEAN, 2);
  });
  it("leans over the pointer, never so far that it would fall", () => {
    const u = createUmbrella();
    shelter(u, 9000, 1, 200);
    expect(u.target).toBeGreaterThan(0.2);
    expect(u.target).toBeLessThan(0.45);
    shelter(u, 9000, 0, 200);
    expect(u.target).toBeCloseTo(REST_LEAN, 6);
  });
  it("the ribs keep their length while it shuts, and the cloth closes round the stick", () => {
    expect(ribPoint(1, 0).r).toBeGreaterThan(0.95);
    expect(ribPoint(1, 1).r).toBeLessThan(0.25);
    for (const k of [0, 0.5, 1]) {
      let len = 0;
      for (let i = 0; i < 200; i++) {
        const [a, b] = [ribPoint(i / 200, k), ribPoint((i + 1) / 200, k)];
        len += Math.hypot(a.r - b.r, a.y - b.y);
      }
      expect(len).toBeCloseTo(1.28, 2);
      expect(arcOf(k)[0]).toBeLessThan(arcOf(k)[1]);
    }
  });
  it("turns about its foot", () => {
    const p = fromFoot(0, FOOT, 0.3, 100);
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(0, 6);
    expect(fromFoot(0, 0.8, 0.3, 100).x).toBeGreaterThan(0);
  });
  it("flung drops end on the ground", () => {
    const drops: Drop[] = [{ x: 0, y: 0, vx: 50, vy: -100, r: 1, age: 0, life: 9 }];
    for (let i = 0; i < 300; i++) stepDrops(drops, 1 / 60, 100);
    expect(drops).toHaveLength(0);
  });
  it("params fall back to the defaults", () => {
    expect(parseUmbrellaParams({ gust: "x" })).toEqual(UMBRELLA_DEFAULTS);
  });
});
