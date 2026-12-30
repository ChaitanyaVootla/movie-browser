import { describe, expect, it } from "vitest";
import { ballAtRest, ballMatrix, createBall, crackAt, glassPoint, stepBall } from "./motion";

const TRACK = { min: -0.5, max: 2.4 };
const DT = 1 / 60;

describe("gyrosphere motion", () => {
  it("rolls off hard after a hit, comes home and stops", () => {
    const b = createBall();
    Object.assign(b, { v: 6.4, vy: 1.7 });
    let far = 0;
    let t = 0;
    while (!ballAtRest(b) && t < 20) {
      stepBall(b, 0, TRACK, DT);
      far = Math.max(far, b.x);
      expect(Math.abs(b.swing)).toBeLessThanOrEqual(0.75);
      t += DT;
    }
    expect(far).toBeGreaterThan(1.2);
    expect(Math.abs(b.x)).toBeLessThan(0.06);
    expect(t).toBeLessThan(12);
  });
  it("never leaves its track, on slow frames either", () => {
    const b = createBall();
    for (let i = 0; i < 200; i++) {
      stepBall(b, i % 60 < 30 ? -40 : 40, TRACK, 0.05);
      expect(b.x).toBeGreaterThanOrEqual(TRACK.min);
      expect(b.x).toBeLessThanOrEqual(TRACK.max);
    }
  });
  it("carries a point of the glass round with it", () => {
    const [x, y, z] = glassPoint(1.3, 0.3, 0.2);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1);
    const m = ballMatrix(1.3);
    // Back to the view it is where it was put.
    expect(m[0] * x + m[1] * y + m[2] * z).toBeCloseTo(0.3);
    expect(m[3] * x + m[4] * y + m[5] * z).toBeCloseTo(0.2);
  });
  it("cracks at once and heals", () => {
    expect(crackAt(-1)).toEqual({ r: 0, a: 0 });
    expect(crackAt(0.12).r).toBeGreaterThan(0.55);
    expect(crackAt(2).a).toBe(1);
    expect(crackAt(5.3).a).toBe(0);
  });
});
