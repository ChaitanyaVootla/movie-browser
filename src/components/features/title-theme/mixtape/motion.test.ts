import { describe, expect, it } from "vitest";
import { FLOAT_PERIOD_S, MAX_TILT, REST_TILT, createTilt, floatPose, kickTilt, stepTilt, tiltSettled, tiltTarget } from "./motion";

describe("float", () => {
  it("is periodic (a seamless looping animation) and small", () => {
    for (const t of [0, 3.3, 11, 27]) {
      const a = floatPose(t);
      const b = floatPose(t + FLOAT_PERIOD_S);
      expect(b.x).toBeCloseTo(a.x, 6);
      expect(b.y).toBeCloseTo(a.y, 6);
      expect(b.roll).toBeCloseTo(a.roll, 6);
    }
    let maxY = 0;
    let maxRoll = 0;
    for (let t = 0; t < FLOAT_PERIOD_S; t += 0.1) {
      const f = floatPose(t);
      maxY = Math.max(maxY, Math.abs(f.y));
      maxRoll = Math.max(maxRoll, Math.abs(f.roll));
    }
    expect(maxY).toBeGreaterThan(5);
    expect(maxY).toBeLessThan(7.5);
    expect(maxRoll).toBeGreaterThan(3.5);
    expect(maxRoll).toBeLessThan(5);
  });
});

describe("tilt", () => {
  it("turns its face toward a near pointer, up to the limit, and ignores a far one", () => {
    const right = tiltTarget(150, 0, 150, true);
    expect(right.y).toBeGreaterThan(REST_TILT.y + 8);
    const below = tiltTarget(0, 150, 150, true);
    expect(below.x).toBeLessThan(REST_TILT.x - 8);
    const far = tiltTarget(2000, 0, 150, true);
    expect(far).toEqual({ x: REST_TILT.x, y: REST_TILT.y });
    expect(tiltTarget(150, 0, 150, false)).toEqual({ x: REST_TILT.x, y: REST_TILT.y });
    for (const [dx, dy] of [[400, 400], [-400, -400], [0, 0]]) {
      const t = tiltTarget(dx, dy, 150, true);
      expect(Math.abs(t.x - REST_TILT.x * 0.4)).toBeLessThanOrEqual(MAX_TILT + 1e-9);
      expect(Math.abs(t.y - REST_TILT.y * 0.4)).toBeLessThanOrEqual(MAX_TILT + 1e-9);
    }
  });
  it("the spring overshoots a little, then settles; a jolt wobbles and dies away", () => {
    const s = createTilt();
    const target = { x: REST_TILT.x, y: REST_TILT.y + 15 };
    let peak = s.y;
    for (let i = 0; i < 120; i++) {
      stepTilt(s, target, 1 / 60);
      peak = Math.max(peak, s.y);
    }
    expect(peak).toBeGreaterThan(target.y);
    expect(peak).toBeLessThan(target.y + 3);
    for (let i = 0; i < 120; i++) stepTilt(s, target, 1 / 60);
    expect(tiltSettled(s, target)).toBe(true);
    kickTilt(s, "play");
    stepTilt(s, target, 1 / 60);
    expect(tiltSettled(s, target)).toBe(false);
    let swing = 0;
    for (let i = 0; i < 30; i++) {
      stepTilt(s, target, 1 / 60);
      swing = Math.max(swing, Math.abs(s.z));
    }
    expect(swing).toBeGreaterThan(0.5);
    for (let i = 0; i < 240; i++) stepTilt(s, target, 1 / 60);
    expect(tiltSettled(s, target)).toBe(true);
  });
});

describe("link pop", () => {
  it("rises fast, comes back to rest by the end, and the flash peaks early", async () => {
    const { POP_MS, popEnvelope, flashEnvelope } = await import("./motion");
    expect(popEnvelope(0)).toBe(0);
    expect(popEnvelope(130)).toBeCloseTo(1);
    expect(popEnvelope(60)).toBeGreaterThan(0.6);
    expect(popEnvelope(POP_MS)).toBe(0);
    expect(Math.abs(popEnvelope(POP_MS - 5))).toBeLessThan(0.05);
    let min = 1;
    for (let t = 130; t < POP_MS; t += 5) min = Math.min(min, popEnvelope(t));
    expect(min).toBeLessThan(0);
    expect(min).toBeGreaterThan(-0.1);
    expect(flashEnvelope(70)).toBeCloseTo(1);
    expect(flashEnvelope(400)).toBeLessThan(0.1);
  });
});
