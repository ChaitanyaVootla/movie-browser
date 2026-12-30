/** The ball on its strip of ground: it rolls, the cabin inside swings like a pendulum, a hit makes it hop. Pure; lengths are ball radii. */

export interface Ball {
  /** Along the ground from its resting place, and speed per second. x is also how far the glass has turned, radians. */
  x: number;
  v: number;
  /** How far the cabin has swung on its axis, radians. */
  swing: number;
  sv: number;
  /** Height off the ground. */
  y: number;
  vy: number;
}
export const createBall = (): Ball => ({ x: 0, v: 0, swing: 0, sv: 0, y: 0, vy: 0 });

/** The ground dips a little where it stands, so it always comes home. */
const DIP = 3.3;
const DRAG = 1.35;
const SWING = 6.4;

export interface Track {
  min: number;
  max: number;
}

/** One step under `push` (radii per s^2). Returns the speed it knocked against an end with, or 0. */
export function stepBall(b: Ball, push: number, track: Track, dt: number): number {
  let knock = 0;
  const n = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    let a = push - DIP * b.x - DRAG * b.v;
    // Grass: a slow ball stays where it is.
    if (push === 0 && Math.abs(b.v) < 0.05 && Math.abs(b.x) < 0.05) {
      a = 0;
      b.v = 0;
    }
    b.v += a * h;
    b.x += b.v * h;
    if ((b.x < track.min && b.v < 0) || (b.x > track.max && b.v > 0)) {
      knock = Math.max(knock, Math.abs(b.v));
      b.x = b.x < track.min ? track.min : track.max;
      a -= b.v * 30;
      b.v *= -0.32;
    }
    b.sv += (-SWING * SWING * b.swing - 2 * 0.13 * SWING * b.sv + 1.1 * a) * h;
    b.swing = Math.max(-0.75, Math.min(0.75, b.swing + b.sv * h));
    if (b.y > 0 || b.vy > 0) {
      b.vy -= 26 * h;
      b.y += b.vy * h;
      if (b.y <= 0) {
        b.y = 0;
        b.vy = b.vy < -0.5 ? -b.vy * 0.3 : 0;
      }
    }
  }
  return knock;
}
export const ballAtRest = (b: Ball): boolean => b.v === 0 && b.y === 0 && b.vy === 0 && Math.abs(b.swing) < 0.004 && Math.abs(b.sv) < 0.03;

/** Seen from a little above. */
const TILT = 0.2;
/** View to glass, for the shader (column-major), after rolling `x` radians to the right. */
export function ballMatrix(x: number): number[] {
  const [c, s, ct, st] = [Math.cos(x), Math.sin(x), Math.cos(TILT), Math.sin(TILT)];
  return [c, s, 0, -s * ct, c * ct, st, s * st, -c * st, ct];
}
/** The point of the glass under a place on the picture (`u`, `v` in radii from the middle, v up). */
export function glassPoint(x: number, u: number, v: number): [number, number, number] {
  const r = Math.hypot(u, v);
  const k = r > 0.55 ? 0.55 / r : 1;
  const [a, b] = [u * k, v * k];
  const c = Math.sqrt(1 - a * a - b * b);
  const m = ballMatrix(x);
  return [m[0] * a + m[3] * b + m[6] * c, m[1] * a + m[4] * b + m[7] * c, m[2] * a + m[5] * b + m[8] * c];
}

/** The crack `t` seconds after the hit: how far it has run, and how much of it is left. */
export function crackAt(t: number): { r: number; a: number } {
  if (t < 0 || t > 5.2) return { r: 0, a: 0 };
  const run = 0.62 * (1 - Math.exp(-t / 0.035)) + 0.42 * Math.min(1, Math.max(0, (t - 0.28) / 0.1));
  const k = Math.min(1, Math.max(0, (t - 2.9) / 2.3));
  return { r: run, a: 1 - k * k * (3 - 2 * k) };
}
