import { describe, expect, it } from "vitest";
import {
  dragAzimuth,
  ELEVATION_MAX,
  ELEVATION_MIN,
  restingRig,
  rigAtRest,
  stepRig,
  targetPose,
  tiltOffsets,
  type RigInput,
  type TiltState,
} from "./camera-rig";
import { cameraBasis } from "./renderer";

const base: RigInput = {
  tilt: 5,
  roll: -4,
  orbit: 55,
  pointer: null,
  extraAzimuth: 0,
  extraElevation: 0,
  scroll: 0,
  falling: false,
};

describe("targetPose", () => {
  it("is exactly the authored pose with no input", () => {
    expect(targetPose(base)).toEqual({ elevationDeg: 5, azimuthDeg: 0, rollDeg: -4, zoom: 1, timeRate: 1 });
  });
  it("orbits with the pointer: right swings the azimuth, above lifts the camera, below dips under the disk", () => {
    const right = targetPose({ ...base, pointer: { x: 1, y: 0 } });
    expect(right.azimuthDeg).toBeGreaterThan(30);
    expect(right.azimuthDeg).toBeLessThanOrEqual(55);
    // The orbit is tilted: a sideways swing also changes the view of the disk.
    expect(right.elevationDeg).toBeGreaterThan(10);
    expect(targetPose({ ...base, extraAzimuth: -30 }).elevationDeg).toBeLessThan(0);
    expect(targetPose({ ...base, pointer: { x: 0, y: -1 } }).elevationDeg).toBeGreaterThan(5);
    expect(targetPose({ ...base, pointer: { x: 0, y: 1 } }).elevationDeg).toBeLessThan(0);
  });
  it("saturates far from the hole and keeps elevation in range", () => {
    const far = targetPose({ ...base, pointer: { x: 40, y: 40 }, extraElevation: -50 });
    expect(far.azimuthDeg).toBeLessThanOrEqual(55);
    expect(far.elevationDeg).toBeGreaterThanOrEqual(ELEVATION_MIN);
    const up = targetPose({ ...base, tilt: 30, pointer: { x: 0, y: -40 }, scroll: 5 });
    expect(up.elevationDeg).toBeLessThanOrEqual(ELEVATION_MAX);
  });
  it("orbit 0 turns the azimuth off", () => {
    expect(targetPose({ ...base, orbit: 0, pointer: { x: 1, y: 0 } }).azimuthDeg).toBe(0);
  });
  it("falling in zooms and slows time; scrolling lifts and pulls back", () => {
    const fall = targetPose({ ...base, falling: true });
    expect(fall.zoom).toBeGreaterThan(2);
    expect(fall.timeRate).toBeLessThan(0.5);
    const away = targetPose({ ...base, scroll: 1 });
    expect(away.elevationDeg).toBeGreaterThan(20);
    expect(away.zoom).toBeLessThan(1);
  });
});

describe("stepRig", () => {
  it("settles on the target, overshooting a little on the way", () => {
    const rig = restingRig(targetPose(base));
    const goal = targetPose({ ...base, pointer: { x: 1, y: 0 } });
    let peak = 0;
    for (let i = 0; i < 300; i++) {
      stepRig(rig, goal, 1 / 60);
      peak = Math.max(peak, rig.pose.azimuthDeg);
    }
    expect(peak).toBeGreaterThan(goal.azimuthDeg);
    expect(peak).toBeLessThan(goal.azimuthDeg * 1.1);
    expect(rigAtRest(rig, goal)).toBe(true);
  });
  it("stays stable on long frames", () => {
    const rig = restingRig(targetPose(base));
    const goal = targetPose({ ...base, falling: true });
    for (let i = 0; i < 40; i++) stepRig(rig, goal, 5);
    expect(Number.isFinite(rig.pose.zoom)).toBe(true);
    expect(Math.abs(rig.pose.zoom - goal.zoom)).toBeLessThan(0.01);
  });
});

describe("tiltOffsets", () => {
  it("is zero at the attitude the phone is held in, and drifts home when held tilted", () => {
    const s: TiltState = { base: null };
    expect(tiltOffsets(s, 40, 0, 0.016)).toEqual({ azimuth: 0, elevation: 0 });
    const first = tiltOffsets(s, 40, 15, 0.016);
    expect(first.azimuth).toBeGreaterThan(15);
    let later = first;
    for (let i = 0; i < 1200; i++) later = tiltOffsets(s, 40, 15, 0.016); // ~19 s held
    expect(Math.abs(later.azimuth)).toBeLessThan(1);
  });
  it("is bounded", () => {
    const s: TiltState = { base: null };
    tiltOffsets(s, 0, 0, 0);
    const o = tiltOffsets(s, 170, 90, 0);
    expect(Math.abs(o.azimuth)).toBeLessThanOrEqual(40);
    expect(Math.abs(o.elevation)).toBeLessThanOrEqual(12);
  });
});

describe("dragAzimuth", () => {
  it("maps a drag across the screen to at most the orbit", () => {
    expect(dragAzimuth(0, 390, 55)).toBe(0);
    expect(dragAzimuth(195, 390, 55)).toBeGreaterThan(30);
    expect(Math.abs(dragAzimuth(-5000, 390, 55))).toBeLessThanOrEqual(55);
    expect(dragAzimuth(100, 0, 55)).toBe(0);
  });
});

describe("cameraBasis", () => {
  const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * (b[i] ?? 0), 0);
  it("is orthonormal and looks at the hole from any pose", () => {
    for (const pose of [
      { elevationDeg: 5, azimuthDeg: 0, rollDeg: -4 },
      { elevationDeg: -12, azimuthDeg: 50, rollDeg: 3 },
      { elevationDeg: 33, azimuthDeg: -70, rollDeg: 0 },
    ]) {
      const { cam, fwd, right, up } = cameraBasis(pose);
      for (const v of [fwd, right, up]) expect(dot(v, v)).toBeCloseTo(1, 6);
      expect(dot(fwd, right)).toBeCloseTo(0, 6);
      expect(dot(fwd, up)).toBeCloseTo(0, 6);
      expect(dot(right, up)).toBeCloseTo(0, 6);
      const len = Math.sqrt(dot(cam, cam));
      expect(dot(fwd, cam) / len).toBeCloseTo(-1, 6);
      // The camera's height over the disk plane follows the elevation.
      expect(cam[1] / len).toBeCloseTo(Math.sin((pose.elevationDeg * Math.PI) / 180), 6);
    }
  });
  it("at azimuth 0 matches the original fixed camera", () => {
    const el = (5 * Math.PI) / 180;
    const { cam, fwd } = cameraBasis({ elevationDeg: 5, azimuthDeg: 0, rollDeg: 0 });
    const r0 = Math.hypot(cam[0], cam[1], cam[2]);
    expect(cam[0]).toBeCloseTo(0, 9);
    expect(cam[1]).toBeCloseTo(r0 * Math.sin(el), 9);
    expect(fwd[2]).toBeCloseTo(-Math.cos(el), 9);
  });
});
