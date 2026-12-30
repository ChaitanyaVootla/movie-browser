/** The umbrella's balance, its lean toward the pointer, and the snap shut and open. Pure. */
import { clamp, stepSpring, type Spring } from "../kit";

export interface Umbrella {
  /** Lean, radians: positive to the right. It stands on its crook. */
  lean: Spring;
  target: number;
  /** Turn about the shaft, radians, and its speed. */
  spin: number;
  spinV: number;
  /** 0 open .. 1 shut. */
  shut: Spring;
  /** Seconds since the click; -1 = at rest. */
  t: number;
  /** Set for one step when it bursts open (fling the water). */
  burst: boolean;
}
export const REST_LEAN = -0.1;
export const REST_SPIN = 0.35;
export const createUmbrella = (): Umbrella => ({ lean: { x: REST_LEAN, v: 0 }, target: REST_LEAN, spin: REST_SPIN, spinV: 0, shut: { x: 0, v: 0 }, t: -1, burst: false });

/** Leans its cloth over a pointer `dx` px to the right of its foot; `near` 0..1. */
export function shelter(u: Umbrella, dx: number, near: number, tall: number): void {
  u.target = REST_LEAN + (clamp(dx / tall, -0.62, 0.62) * 0.62 - REST_LEAN) * near;
}
export const OPEN_AT = 0.62;
export function snap(u: Umbrella): boolean {
  if (u.t >= 0) return false;
  u.t = 0;
  u.lean.v += 0.5;
  return true;
}
/** Slopes of the canopy's arc (crown, hem) for a given shut. Past open, the cloth blows up a little. */
export function arcOf(shut: number): [number, number] {
  const k = clamp(shut, -0.16, 1);
  return [0.12 + 1.26 * k, 1.05 + 0.45 * k];
}
/** One step; true while anything moves. */
export function stepUmbrella(u: Umbrella, dt: number): boolean {
  u.burst = false;
  let shut = 0;
  if (u.t >= 0) {
    const before = u.t;
    u.t += dt;
    shut = u.t < OPEN_AT ? 1 : 0;
    if (before < OPEN_AT && u.t >= OPEN_AT) {
      u.burst = true;
      u.spinV = 15;
      u.shut.v = -9;
      u.lean.v -= 0.7;
    }
    if (u.t > 4.2) u.t = -1;
  }
  stepSpring(u.shut, shut, dt, shut ? 3.6 : 3, shut ? 0.95 : 0.42);
  u.spin += u.spinV * dt;
  u.spinV *= Math.exp(-dt * 1.5);
  if (u.spinV < 0.9) {
    // The last of the turn settles on a rib, so it always comes to rest the same way.
    const turn = Math.PI * 2;
    const home = REST_SPIN + Math.round((u.spin - REST_SPIN) / turn + (u.spinV > 0.05 ? 0.2 : 0)) * turn;
    const s: Spring = { x: u.spin, v: u.spinV };
    stepSpring(s, home, dt, 0.32, 1);
    u.spin = s.x;
    u.spinV = s.v;
  }
  stepSpring(u.lean, u.target, dt, 0.55, 0.42);
  const moving =
    u.t >= 0 && u.t < OPEN_AT + 0.4 ||
    Math.abs(u.shut.x) > 0.002 || Math.abs(u.shut.v) > 0.02 ||
    Math.abs(u.lean.x - u.target) > 0.0015 || Math.abs(u.lean.v) > 0.004 ||
    Math.abs(u.spinV) > 0.01;
  if (!moving) {
    u.t = -1;
    u.spin = REST_SPIN;
    u.spinV = 0;
  }
  return moving;
}
