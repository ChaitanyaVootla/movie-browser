import { describe, expect, it } from "vitest";
import { SHADOW_RADIUS_RS } from "@/components/features/title-theme/black-hole";
import { dilationFactor } from "@/lib/interstellar/time-dilation";
import {
  DISK_OUT_RS,
  EINSTEIN_RS,
  MARKINGS,
  orbitAt,
  SHADOW_RS,
  spinShapes,
  stagePlace,
  WIDE_MIN,
} from "./markings";

describe("the diagram's geometry", () => {
  it("uses the renderer's own shadow size", () => {
    expect(SHADOW_RS).toBeCloseTo(SHADOW_RADIUS_RS, 3);
  });

  it("has seven markings, each with its own id, at least a 44px target apart on a phone", () => {
    expect(new Set(MARKINGS.map((m) => m.id)).size).toBe(7);
    const { k } = stagePlace(390, 354);
    for (const a of MARKINGS) {
      for (const b of MARKINGS) {
        if (a === b) continue;
        expect(Math.hypot(a.x - b.x, a.y - b.y) * k, `${a.id} / ${b.id}`).toBeGreaterThanOrEqual(40);
      }
    }
  });

  it("keeps every marking inside the stage, on a phone and on a wide screen", () => {
    for (const [w, h] of [
      [390, 354],
      [360, 290],
      [WIDE_MIN, 768],
      [1440, 900],
      [2174, 1263],
    ] as const) {
      const place = stagePlace(w, h);
      for (const m of MARKINGS) {
        const x = place.cx + m.x * place.k;
        const y = place.cy - m.y * place.k;
        expect(x, `${m.id} x at ${w}`).toBeGreaterThanOrEqual(22);
        expect(x, `${m.id} x at ${w}`).toBeLessThanOrEqual(w - 22);
        expect(y, `${m.id} y at ${w}x${h}`).toBeGreaterThanOrEqual(22);
        expect(y, `${m.id} y at ${w}x${h}`).toBeLessThanOrEqual(h - 22);
      }
    }
  });

  it("puts the Einstein ring about three shadow radii out", () => {
    expect(EINSTEIN_RS / SHADOW_RS).toBeGreaterThan(2.9);
    expect(EINSTEIN_RS / SHADOW_RS).toBeLessThan(3.3);
  });

  it("flattens and shifts the shadow as the hole spins", () => {
    const none = spinShapes("none");
    const film = spinShapes("film");
    const max = spinShapes("gargantua");
    expect(none.shadowLeft).toBeCloseTo(-SHADOW_RS, 3);
    expect(none.ergosphere).toBeNull();
    expect(film.shadowLeft).toBeGreaterThan(none.shadowLeft);
    expect(max.shadowLeft).toBeGreaterThan(film.shadowLeft);
    expect(max.shadowRight).toBeGreaterThan(none.shadowRight);
    expect(max.horizon).toBeCloseTo(0.5, 3);
    expect(none.iscoSlowdown).toBeCloseTo(Math.SQRT2, 6);
  });

  it("runs the orbit slider from the innermost stable orbit to the disk's edge", () => {
    const near = orbitAt(0, "none");
    expect(near.innermost).toBe(true);
    expect(near.r).toBeCloseTo(6, 9);
    expect(orbitAt(1, "none").r).toBeCloseTo(DISK_OUT_RS * 2, 6);
    // Slowdown falls the whole way out, for every spin.
    for (const mode of ["none", "film", "gargantua"] as const) {
      let last = Infinity;
      for (let t = 0; t <= 1.0001; t += 0.05) {
        const o = orbitAt(t, mode);
        expect(o.slowdown).toBeLessThan(last);
        expect(o.x).toBeLessThan(0);
        last = o.slowdown;
      }
    }
    // Gargantua's closest orbit is the film's hour for seven years, on the flat edge.
    const miller = orbitAt(0, "gargantua");
    expect(miller.slowdown / dilationFactor(7)).toBeGreaterThan(0.98);
    expect(miller.slowdown / dilationFactor(7)).toBeLessThan(1.02);
    expect(miller.x).toBeCloseTo(spinShapes("gargantua").shadowLeft, 1);
  });
});
