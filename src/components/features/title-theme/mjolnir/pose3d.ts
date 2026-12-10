/**
 * The hammer's attitude in 3D. Pure.
 *
 * Hammer space: unit = the head's width; x = the head's long axis (its
 * striking faces are at +-0.5), y = up the handle, z = toward the viewer.
 * View space: x right, y up, z toward the viewer, an orthographic camera.
 *
 * It is seen a little from above and from the right (the base yaw and pitch),
 * the pointer turns it a few degrees more or less (the "look", on a heavy
 * over-damped spring), the flight turns it in the picture plane (the 2D
 * `angle` of motion.ts) and spins it about the handle.
 */

import { clamp } from "../kit/geometry";
import { BACK_S, HANG_S, LIFT_S, OUT_S, type Flight } from "./motion";

/** Half extents of the head and the pommel's top, in head widths (the shader's numbers). */
export const HEAD_HALF = { x: 0.5, y: 0.35, z: 0.35 } as const;
export const POMMEL_TOP = 1.113;

export const BASE_YAW = -0.173;
export const BASE_PITCH = 0.143;
/** The most the pointer turns it: 6 degrees of yaw, 4 of pitch. */
export const MAX_LOOK_YAW = 0.105;
export const MAX_LOOK_PITCH = 0.07;
/** Whole turns about the handle in one call (a half turn already looks the same: the head is symmetric). */
export const SPIN_TURNS = 4;

export type Mat3 = [number, number, number, number, number, number, number, number, number];

/** Column-major product a*b. */
export function mul(a: Mat3, b: Mat3): Mat3 {
  const o = [0, 0, 0, 0, 0, 0, 0, 0, 0] as Mat3;
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
  return o;
}

export function apply(m: Mat3, x: number, y: number, z: number): [number, number, number] {
  return [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
}

const rotX = (a: number): Mat3 => [1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a)];
const rotY = (a: number): Mat3 => [Math.cos(a), 0, -Math.sin(a), 0, 1, 0, Math.sin(a), 0, Math.cos(a)];
const rotZ = (a: number): Mat3 => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];

export interface Attitude {
  /** Hammer space -> view space. */
  rot: Mat3;
  /**
   * Where the block's centre is, relative to the middle of the front face's
   * bottom edge line: `foot` head widths above the lowest point of the block,
   * `side` head widths to the right of the front face's centre (upright frame).
   */
  foot: number;
  side: number;
}

/**
 * The attitude for a look (yaw, pitch added to the base view), the flight's
 * in-plane `angle` (screen radians, clockwise) and the spin about the handle.
 * The view is rolled so the block's bottom front edge stays level: it stands
 * on a flat letter top however it is looked at.
 */
export function attitude(lookYaw: number, lookPitch: number, angle = 0, spin = 0): Attitude {
  const view = mul(rotX(BASE_PITCH + lookPitch), rotY(BASE_YAW + lookYaw));
  const e = apply(view, 1, 0, 0);
  const level = mul(rotZ(-Math.atan2(e[1], e[0])), view);
  let low = Infinity;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) low = Math.min(low, apply(level, sx * HEAD_HALF.x, -HEAD_HALF.y, sz * HEAD_HALF.z)[1]);
  const front = apply(level, 0, 0, HEAD_HALF.z);
  return { rot: mul(rotZ(-angle), mul(level, rotY(spin))), foot: -low, side: -front[0] };
}

/**
 * Where the pointer asks it to turn: toward the pointer, most when the pointer
 * is about a head's width away, nothing beyond `range` px. (dx, dy) is the
 * pointer from the head's centre in screen px (y down).
 */
export function lookTarget(dx: number, dy: number, range: number): { yaw: number; pitch: number } {
  const d = Math.hypot(dx, dy);
  if (!(range > 0) || d >= range) return { yaw: 0, pitch: 0 };
  const near = Math.min(1, (1 - d / range) * 2.2);
  const strength = near * near * (3 - 2 * near);
  const half = range * 0.4;
  return {
    yaw: clamp(dx / half, -1, 1) * MAX_LOOK_YAW * strength,
    pitch: clamp(dy / half, -1, 1) * MAX_LOOK_PITCH * strength,
  };
}

export interface Look {
  yaw: number;
  pitch: number;
  vYaw: number;
  vPitch: number;
}

/** A heavy, over-damped spring: it comes round slowly and never overshoots. */
export function stepLook(l: Look, target: { yaw: number; pitch: number }, dt: number, k = 16, c = 9): void {
  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    l.vYaw += (k * (target.yaw - l.yaw) - c * l.vYaw) * h;
    l.yaw += l.vYaw * h;
    l.vPitch += (k * (target.pitch - l.pitch) - c * l.vPitch) * h;
    l.pitch += l.vPitch * h;
  }
}

export function lookAtRest(l: Look, target: { yaw: number; pitch: number }): boolean {
  return Math.abs(l.yaw - target.yaw) < 0.0006 && Math.abs(l.pitch - target.pitch) < 0.0006 && Math.abs(l.vYaw) < 0.003 && Math.abs(l.vPitch) < 0.003;
}

const FLIGHT_S = LIFT_S + OUT_S + HANG_S + BACK_S;
/** The spin is over this long before the landing: it comes down square. */
const SPIN_END_S = FLIGHT_S - BACK_S * 0.22;

/** Seconds since the call. */
export function flightClock(f: Flight): number {
  switch (f.phase) {
    case "rest":
      return 0;
    case "lift":
      return f.t;
    case "out":
      return LIFT_S + f.t;
    case "hang":
      return LIFT_S + OUT_S + f.t;
    case "back":
      return LIFT_S + OUT_S + HANG_S + f.t;
  }
}

/** The spin about the handle, radians: eased in from the lift, fastest in the air, done before it lands. */
export function spinAt(f: Flight): number {
  if (f.phase === "rest") return 0;
  const u = clamp(flightClock(f) / SPIN_END_S, 0, 1);
  // Smootherstep: no jump in the rate at either end.
  const e = u * u * u * (u * (u * 6 - 15) + 10);
  return e * SPIN_TURNS * Math.PI * 2;
}
