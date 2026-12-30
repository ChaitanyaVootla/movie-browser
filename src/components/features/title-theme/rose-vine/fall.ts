/** How a lost petal comes down: a light bowl that sails, rocks and turns. Pure. Lengths in css px, y up. */
import type { Petal } from "./rose";
import { cross, dot, plus, size, spun, turn, type Quat, type Vec3 } from "./turn";

export type Way = "hand" | "air" | "rest" | "ring";
export interface Flier {
  petal: Petal;
  /** Size of the flower it came from. */
  size: number;
  /** How far it is unrolled. */
  open: number;
  /** Its lean when it let go: in its own space the hollow looks along [0, sin, -cos]. */
  lean: number;
  /** 0 as it sat in the flower, 1 unrolled. */
  loose: number;
  at: Vec3;
  q: Quat;
  v: Vec3;
  w: Vec3;
  way: Way;
  /** Seconds in this state. */
  age: number;
  gold: boolean;
  /** 1 there, 0 gone. */
  show: number;
  seed: number;
  /** For the golden ring: where in the row it flies. */
  turnAt: number;
  /** It has left the ring. */
  out: boolean;
  /** The breath it rides on (px/s), dying away. */
  drift: number;
}

/** Which way the hollow side looks, in the petal's own space. */
export const hollow = (f: Flier): Vec3 => [0, Math.sin(f.lean), -Math.cos(f.lean)];

const WEIGHT = 430;
/** One step through still air plus `wind`. */
export function fly(f: Flier, wind: Readonly<Vec3>, dt: number): void {
  const n = turn(f.q, hollow(f));
  const rel: Vec3 = [f.v[0] - wind[0], f.v[1] - wind[1], f.v[2] - wind[2]];
  const face = dot(rel, n);
  const flat = plus(rel, n, -face);
  // A sheet is slowed by its face, hardly by its edge.
  const drag = Math.min(1, 5.4 * dt);
  const slip = Math.min(1, 0.9 * dt);
  for (let c = 0; c < 3; c++) f.v[c] -= n[c] * face * drag + flat[c] * slip;
  f.v[1] -= WEIGHT * dt;
  // The air presses in front of its middle: it pitches up, stalls, and slides the other way.
  const lift = cross(n, flat);
  const right = cross(n, [0, 1, 0]);
  const k = -0.00042 * face;
  const calm = Math.max(0, 1 - 2.1 * dt);
  for (let c = 0; c < 3; c++) f.w[c] = f.w[c] * calm + (lift[c] * k + right[c] * 3.4) * dt * (c === 1 ? 0.6 : 1);
  f.w[1] += Math.sin(f.age * 2.1 + f.seed * 20) * 2.2 * dt;
  const s = size(f.w);
  if (s > 9) for (let c = 0; c < 3; c++) f.w[c] *= 9 / s;
  for (let c = 0; c < 3; c++) f.at[c] += f.v[c] * dt;
  f.q = spun(f.q, f.w, dt);
}
