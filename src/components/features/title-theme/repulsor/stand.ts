/**
 * How the shield stands and takes a hit. Pure: units are the shield's radius, seconds, radians.
 * A click charges the glow, fires a beam for a moment, the shield is driven back on its rim,
 * rocks and comes to rest again; the burnt spot cools slowly.
 */
import { clamp, rotation, stepSpring, type Point, type Spring } from "../kit";

/** At rest: turned to the light of the fight, leaning back and against the letter. */
export const REST = { yaw: 0.44, pitch: -0.17, roll: 0.13 };
export const CHARGE = 0.24;
export const BURN = 0.42;
const SPENT = 2.6;

export interface Stand {
  yaw: Spring;
  pitch: Spring;
  roll: Spring;
  /** Slide along the floor (right = positive). */
  slide: Spring;
  /** Seconds since the click; below 0 = no shot. */
  t: number;
  /** Beam strength, scorch heat, light of the fight, each 0..1. */
  beam: number;
  heat: number;
  flicker: number;
  /** Gathered light at the pointer. */
  charge: number;
  /** The beam's push: from the origin toward the shield (screen, y down) and which side of the middle it strikes. */
  dir: Point;
  arm: Point;
}
export const createStand = (): Stand => ({ yaw: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 }, slide: { x: 0, v: 0 }, t: -1, beam: 0, heat: 0, flicker: 0, charge: 0, dir: { x: -1, y: 0 }, arm: { x: 0, y: 0 } });

/** Fires; false while the last shot is still in the air. */
export function fire(s: Stand, dir: Point, arm: Point): boolean {
  if (s.t >= 0 && s.t < CHARGE + BURN + 0.25) return false;
  s.t = 0;
  s.dir = dir;
  s.arm = arm;
  return true;
}
export interface StandStep {
  moving: boolean;
  /** The beam reached the metal in this step. */
  hit: boolean;
}
export function stepStand(s: Stand, dt: number, near: number): StandStep {
  let hit = false;
  let push = 0;
  if (s.t >= 0) {
    const was = s.t;
    s.t += dt;
    if (was < CHARGE && s.t >= CHARGE) {
      hit = true;
      s.heat = 1;
      s.pitch.v -= 2.6;
      s.slide.v += s.dir.x * 1.5;
      s.yaw.v += clamp(-s.arm.x, -1, 1) * 2.6 + s.dir.x * 0.6;
      s.roll.v += clamp(s.arm.y * s.dir.x - s.arm.x * s.dir.y, -1, 1) * 1.6;
    }
    const b = s.t - CHARGE;
    if (b >= 0 && b < BURN) {
      push = 1;
      s.beam = Math.min(1, b / 0.03) * Math.min(1, (BURN - b) / 0.1) * (0.86 + 0.14 * Math.sin(s.t * 173));
      s.heat = 1;
    } else s.beam = 0;
    if (s.t > 4) s.t = -1;
  }
  s.heat *= Math.exp(-dt * (s.beam > 0 ? 0 : s.heat > 0.3 ? 0.95 : 0.55));
  if (s.heat < 0.012) s.heat = 0;
  s.flicker *= Math.exp(-dt * 9);
  if (s.flicker < 0.01) s.flicker = 0;
  const charging = s.t >= 0 && s.t < CHARGE;
  // Spent after a shot: the charge gathers again only when the spot has cooled a little.
  const goal = charging ? 1.6 : s.beam > 0 ? 1.2 : s.t >= 0 && s.t < SPENT ? 0 : near;
  s.charge += (goal - s.charge) * (1 - Math.exp(-dt * (charging ? 16 : goal > s.charge ? 3.2 : 7)));
  if (goal === 0 && s.charge < 0.01) s.charge = 0;
  stepSpring(s.pitch, push * -0.3, dt, 1.9, 0.24);
  stepSpring(s.slide, push * s.dir.x * 0.09, dt, 1.7, 0.6);
  stepSpring(s.yaw, push * clamp(-s.arm.x, -1, 1) * 0.12, dt, 2.1, 0.26);
  stepSpring(s.roll, 0, dt, 2.4, 0.2);
  const still = [s.pitch, s.slide, s.yaw, s.roll].every((k) => Math.abs(k.x) < 0.0008 && Math.abs(k.v) < 0.012);
  if (still && !push) for (const k of [s.pitch, s.slide, s.yaw, s.roll]) Object.assign(k, { x: 0, v: 0 });
  return { moving: !still || charging || s.beam > 0 || s.heat > 0 || s.flicker > 0 || Math.abs(goal - s.charge) > 0.01, hit };
}
export interface Pose {
  /** Object to world, row by row (the shader reads it as world to object). */
  m: number[];
  /** Middle of the rim circle above the floor and beside its place. */
  x: number;
  y: number;
}
export function poseOf(s: Stand): Pose {
  // It can only tip back, and never past lying on the letter.
  const m = rotation(REST.yaw + s.yaw.x, REST.pitch + clamp(s.pitch.x, -0.75, 0.12), REST.roll + s.roll.x);
  // The rim circle's lowest point touches the floor.
  return { m, x: s.slide.x, y: Math.sqrt(Math.max(0, 1 - m[5] * m[5])) };
}
/** World offset from the rim's middle (radii, y up) to a point on the face, object space. Null = beside the shield. */
export function onFace(m: readonly number[], x: number, y: number): [number, number, number] | null {
  const n = [m[2], m[5], m[8]];
  let z = 0;
  let out: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    out = [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, 0];
    const dome = 0.2 * (1 - out[0] ** 2 - out[1] ** 2);
    z = (dome - n[0] * x - n[1] * y) / Math.max(0.2, n[2]);
  }
  const r = Math.hypot(out[0], out[1]);
  return r > 1 ? null : [out[0], out[1], 0.2 * (1 - r * r)];
}
/** Direction the beam leaves the metal (screen, y down): mirrored on the face's normal there. */
export function bounce(m: readonly number[], at: readonly [number, number, number], dir: Point): Point {
  const o = [at[0] * 0.4, at[1] * 0.4, 1];
  const n = [m[0] * o[0] + m[1] * o[1] + m[2] * o[2], m[3] * o[0] + m[4] * o[1] + m[5] * o[2], m[6] * o[0] + m[7] * o[1] + m[8] * o[2]];
  const l = Math.hypot(n[0], n[1], n[2]);
  const d = [dir.x * 0.85, -dir.y * 0.85, -0.53];
  const k = (2 * (d[0] * n[0] + d[1] * n[1] + d[2] * n[2])) / (l * l);
  const r = { x: d[0] - k * n[0], y: -(d[1] - k * n[1]) };
  const rl = Math.hypot(r.x, r.y) || 1;
  return { x: r.x / rl, y: r.y / rl };
}
