import { describe, expect, it } from "vitest";
import { aeroFor, createRng, stepPlate, type PlateState } from "./aero";

const L = 70;

function drop(drive: number, th: number, om: number, fallPx = 500) {
  const a = aeroFor(L);
  const s: PlateState = { u: 0, v: 30, th, om, drive };
  let x = 0;
  let y = 0;
  let t = 0;
  let minV = Infinity;
  let maxV = -Infinity;
  const dt = 1 / 240;
  while (y < fallPx && t < 30) {
    stepPlate(s, dt, a, 0, 0);
    x += s.u * dt;
    y += s.v * dt;
    t += dt;
    if (t > 1) {
      minV = Math.min(minV, s.v);
      maxV = Math.max(maxV, s.v);
    }
  }
  return { t, x, turns: Math.abs(s.th - th) / (2 * Math.PI), minV, maxV, s };
}

describe("plate model", () => {
  it("falls slowly flat and fast on edge (terminal speeds)", () => {
    const a = aeroFor(L);
    // Pinned orientation: no torque integration, only the linear motion.
    const settle = (th: number) => {
      const s: PlateState = { u: 0, v: 0, th, om: 0, drive: 0 };
      for (let i = 0; i < 4000; i++) {
        stepPlate(s, 1 / 240, a, 0, 0);
        s.th = th;
        s.om = 0;
        s.u = 0;
      }
      return s.v;
    };
    const flat = settle(0);
    const edge = settle(Math.PI / 2);
    expect(flat).toBeGreaterThan(0.8 * L);
    expect(flat).toBeLessThan(1.2 * L);
    expect(edge).toBeGreaterThan(3.5 * L);
    expect(edge / flat).toBeGreaterThan(3);
  });

  it("tumbles end over end with a strong drive, sliding sideways", () => {
    const r = drop(1.4, 0.4, 2);
    expect(r.turns).toBeGreaterThan(1.2);
    expect(Math.abs(r.x)).toBeGreaterThan(100);
    // Speeds up and slows down through each turn.
    expect(r.maxV - r.minV).toBeGreaterThan(L);
  });

  it("flutters (rocks without turning over) with no drive", () => {
    const r = drop(0, 0.4, 0.5);
    expect(r.turns).toBeLessThan(0.5);
  });

  it("takes about 5 to 7 s to cross a hero, in either regime", () => {
    for (const drive of [0, 0.6, 1.2]) {
      const r = drop(drive, 0.4, 1, 560);
      expect(r.t).toBeGreaterThan(4);
      expect(r.t).toBeLessThan(9);
    }
  });

  it("rising air lifts it", () => {
    const a = aeroFor(L);
    const s: PlateState = { u: 0, v: 60, th: 0, om: 0, drive: 0 };
    for (let i = 0; i < 240; i++) stepPlate(s, 1 / 240, a, 0, -6 * L);
    expect(s.v).toBeLessThan(0);
  });

  it("the seeded rng replays", () => {
    const a = createRng(5);
    const b = createRng(5);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
