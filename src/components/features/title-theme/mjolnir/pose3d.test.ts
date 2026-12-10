import { describe, expect, it } from "vitest";
import { planFlight, stepFlight } from "./motion";
import { apply, attitude, HEAD_HALF, lookAtRest, lookTarget, MAX_LOOK_PITCH, MAX_LOOK_YAW, SPIN_TURNS, spinAt, stepLook, type Look } from "./pose3d";
import { hammerView } from "./hammer-frame";
import { hammerDims } from "./shape";

describe("attitude", () => {
  it("is a rotation for any look, angle and spin", () => {
    const { rot } = attitude(0.08, -0.05, 1.1, 2.3);
    const cols = [rot.slice(0, 3), rot.slice(3, 6), rot.slice(6, 9)];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const dot = cols[i][0] * cols[j][0] + cols[i][1] * cols[j][1] + cols[i][2] * cols[j][2];
        expect(dot).toBeCloseTo(i === j ? 1 : 0, 6);
      }
  });

  it("shows the top and the right end at rest", () => {
    const { rot } = attitude(0, 0);
    expect(apply(rot, 0, 1, 0)[2]).toBeGreaterThan(0.1);
    expect(apply(rot, 1, 0, 0)[2]).toBeGreaterThan(0.1);
    expect(apply(rot, 0, 0, 1)[2]).toBeGreaterThan(0.95);
  });

  it("keeps the bottom front edge level however it is looked at", () => {
    for (const [yaw, pitch] of [[0, 0], [MAX_LOOK_YAW, MAX_LOOK_PITCH], [-MAX_LOOK_YAW, -MAX_LOOK_PITCH], [MAX_LOOK_YAW, -MAX_LOOK_PITCH]]) {
      const { rot, foot } = attitude(yaw, pitch);
      const a = apply(rot, -HEAD_HALF.x, -HEAD_HALF.y, HEAD_HALF.z);
      const b = apply(rot, HEAD_HALF.x, -HEAD_HALF.y, HEAD_HALF.z);
      expect(a[1]).toBeCloseTo(b[1], 6);
      expect(-a[1]).toBeCloseTo(foot, 6);
      expect(foot).toBeGreaterThan(0.34);
      expect(foot).toBeLessThan(0.46);
    }
  });

  it("stands on the same line whatever the look: the foot does not move on screen", () => {
    const dims = hammerDims(108);
    const base = { pose: { x: 400, y: 200, angle: 0 }, spin: 0, strapPhi: 0, airborne: 0, light: [0, 0, 0, 0] as const, size: 600, dpr: 2, fast: false };
    const footOf = (yaw: number, pitch: number) => {
      const v = hammerView(dims, { ...base, lookYaw: yaw, lookPitch: pitch });
      return v.cy + attitude(yaw, pitch).foot * dims.headW;
    };
    expect(footOf(MAX_LOOK_YAW, MAX_LOOK_PITCH)).toBeCloseTo(footOf(0, 0), 6);
    expect(footOf(-MAX_LOOK_YAW, -MAX_LOOK_PITCH)).toBeCloseTo(footOf(0, 0), 6);
    // A hair below the letter top (pose.y + headH / 2), never above it.
    expect(footOf(0, 0) - (200 + dims.headH / 2)).toBeGreaterThan(0);
    expect(footOf(0, 0) - (200 + dims.headH / 2)).toBeLessThan(4);
  });

  it("redraws only when the picture changes", () => {
    const dims = hammerDims(108);
    const s = { pose: { x: 400, y: 200, angle: 0 }, lookYaw: 0, lookPitch: 0, spin: 0, strapPhi: 0, airborne: 0, light: [0, 0, 0, 0] as const, size: 600, dpr: 2, fast: false };
    expect(hammerView(dims, s).key).toBe(hammerView(dims, { ...s, pose: { x: 10, y: 20, angle: 0 } }).key);
    expect(hammerView(dims, s).key).not.toBe(hammerView(dims, { ...s, lookYaw: 0.01 }).key);
  });
});

describe("the look", () => {
  it("turns toward a near pointer, never more than a few degrees, and not at all from afar", () => {
    expect(lookTarget(500, 0, 280)).toEqual({ yaw: 0, pitch: 0 });
    const right = lookTarget(100, 0, 280);
    expect(right.yaw).toBeGreaterThan(0.02);
    expect(lookTarget(-100, 0, 280).yaw).toBeCloseTo(-right.yaw, 9);
    expect(lookTarget(0, -100, 280).pitch).toBeLessThan(0);
    for (let x = -300; x <= 300; x += 15)
      for (let y = -300; y <= 300; y += 15) {
        const t = lookTarget(x, y, 280);
        expect(Math.abs(t.yaw)).toBeLessThanOrEqual(MAX_LOOK_YAW);
        expect(Math.abs(t.pitch)).toBeLessThanOrEqual(MAX_LOOK_PITCH);
      }
  });

  it("is heavy: it comes round slowly, never overshoots, and settles", () => {
    const l: Look = { yaw: 0, pitch: 0, vYaw: 0, vPitch: 0 };
    const target = { yaw: 0.1, pitch: -0.06 };
    let peak = 0;
    let at150 = 0;
    for (let i = 0; i < 240; i++) {
      stepLook(l, target, 1 / 60);
      peak = Math.max(peak, l.yaw);
      if (i === 8) at150 = l.yaw;
    }
    expect(at150).toBeLessThan(0.03);
    expect(peak).toBeLessThanOrEqual(0.1 + 1e-6);
    expect(lookAtRest(l, target)).toBe(true);
  });
});

describe("the spin", () => {
  it("starts and ends square, only ever turns one way, and is done before the landing", () => {
    const fly = { left: 80, top: 120, width: 1200, height: 300 };
    const f = planFlight({ x: 489, y: 195 }, { x: 800, y: 180 }, fly, 40);
    expect(spinAt(f)).toBe(0);
    let prev = 0;
    let maxStep = 0;
    let landed = false;
    let last = 0;
    for (let i = 0; i < 2000 && !landed; i++) {
      landed = stepFlight(f, 1 / 240);
      if (landed) break;
      const s = spinAt(f);
      expect(s).toBeGreaterThanOrEqual(prev - 1e-9);
      maxStep = Math.max(maxStep, s - prev);
      prev = s;
      last = s;
    }
    expect(landed).toBe(true);
    expect(last).toBeCloseTo(SPIN_TURNS * Math.PI * 2, 6);
    // No jump: under 9 degrees a step at 240 Hz.
    expect(maxStep).toBeLessThan(0.16);
    expect(spinAt(f)).toBe(0);
  });
});
