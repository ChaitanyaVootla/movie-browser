/** The camera's motors: it turns in short runs with a stop between them, one axis at a time, and it knows a few gestures. Pure. */
import { clamp } from "../kit";

export interface Axis {
  x: number;
  v: number;
  /** Where the present run ends, and the pause before the next one, s. */
  stop: number;
  wait: number;
}
export const createAxis = (x = 0): Axis => ({ x, v: 0, stop: x, wait: 0 });

/** Top speed rad/s and acceleration rad/s^2. */
const TOP = 2.7;
const ACCEL = 26;
/** Closer than this to where it should look, the motor does not bother. */
export const DEAD = 0.045;

/** Steps one motor toward `target`. Returns true on the frame it stops (the mast feels that). */
export function stepAxis(a: Axis, target: number, dt: number, rng: () => number): boolean {
  if (a.wait > 0) {
    a.wait = Math.max(0, a.wait - dt);
    return false;
  }
  if (a.v === 0 && a.x === a.stop) {
    const left = target - a.x;
    if (Math.abs(left) < DEAD) return false;
    // Long ways are taken in runs of uneven length.
    const run = Math.min(Math.abs(left), 0.24 + 0.34 * rng());
    a.stop = Math.abs(left) - run < 0.09 ? target : a.x + Math.sign(left) * run;
  }
  const left = a.stop - a.x;
  const dir = Math.sign(left);
  const brake = Math.sqrt(2 * ACCEL * Math.abs(left));
  const speed = Math.min(TOP, brake, Math.abs(a.v) + ACCEL * dt);
  a.v = dir * speed;
  if (Math.abs(left) <= Math.max(0.004, speed * dt)) {
    a.x = a.stop;
    a.v = 0;
    a.wait = 0.05 + 0.13 * rng();
    return true;
  }
  a.x += a.v * dt;
  return false;
}
export const axisBusy = (a: Axis, target: number): boolean => a.v !== 0 || a.x !== a.stop || Math.abs(target - a.x) >= DEAD || a.wait > 0;

export interface Look {
  yaw: number;
  tilt: number;
}
/** How to look at a point `dx`, `dy` px from the head (y down), as if it were `depth` px in front of it. */
export function lookAt(dx: number, dy: number, depth: number): Look {
  return { yaw: clamp(Math.atan2(dx, depth), -1.2, 1.2), tilt: clamp(Math.atan2(dy, Math.hypot(depth, dx)), -0.42, 0.62) };
}

/** One beat of an answer: look somewhere, or move by a little from there, then hold, s. */
export interface Beat extends Look {
  hold: number;
}
const shift = (l: Look, yaw: number, tilt: number, hold: number): Beat => ({ yaw: l.yaw + yaw, tilt: l.tilt + tilt, hold });

/** The answers it can give: 0 = turns to YES and nods, 1 = turns to NO and shakes its head, 2 = just nods at you. */
export function answer(kind: number, you: Look, yes: Look, no: Look): Beat[] {
  if (kind === 0) return [shift(you, 0, 0.12, 0.12), shift(yes, 0, 0, 0.55), shift(yes, 0, 0.2, 0.02), shift(yes, 0, -0.08, 0.02), shift(yes, 0, 0.18, 0.06), shift(yes, 0, 0, 0.7), shift(you, 0, 0, 0.8)];
  if (kind === 1) return [shift(you, 0, -0.1, 0.12), shift(no, 0, 0, 0.5), shift(no, -0.2, 0, 0.02), shift(no, 0.16, 0, 0.02), shift(no, -0.16, 0, 0.05), shift(no, 0, 0, 0.6), shift(you, 0, 0, 0.8)];
  return [shift(you, 0, 0.32, 0.03), shift(you, 0, -0.14, 0.03), shift(you, 0, 0.3, 0.03), shift(you, 0, -0.08, 0.05), shift(you, 0, 0, 0.8)];
}
