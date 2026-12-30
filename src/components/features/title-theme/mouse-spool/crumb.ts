/** Crumbs of bread: they fall, bounce once, lie, are carried and get smaller with every bite. Pure. */
import { clamp } from "../kit";
import type { Rig } from "./rig";
import type { Floor } from "./ground";
import { len, rotX, rotY, rotZ, times, type M3, type V3 } from "./vec";

export interface Crumb {
  at: V3;
  v: V3;
  turn: M3;
  spin: V3;
  /** Radius, units. */
  r: number;
  seed: number;
  bites: Float32Array;
  bitten: number;
  state: "air" | "lies" | "held" | "hand";
  /** Seconds it has lain. */
  age: number;
  /** A fleck that fell off: nobody wants it, it fades. */
  fleck: boolean;
  /** Who holds it. */
  by: Rig | null;
  /** Which of the crumbs from a hand it is, 1 the first; 0 = it lay there. */
  no: number;
  /** Radians it is still to be turned in the paws. */
  twist: number;
}
export const CRUMB_R = 6.4;
export function createCrumb(at: V3, rnd: () => number, r = CRUMB_R, fleck = false): Crumb {
  const turn = times(rotY(rnd() * 6), times(rotX(rnd() * 6), rotZ(rnd() * 6)));
  return { at: [...at], v: [0, 0, 0], turn, spin: [(rnd() - 0.5) * 14, (rnd() - 0.5) * 8, (rnd() - 0.5) * 16], r, seed: rnd() * 40, bites: new Float32Array(16), bitten: 0, state: "air", age: 0, fleck, by: null, no: 0, twist: 0 };
}
const turnBy = (m: M3, w: V3, dt: number): M3 => times(times(rotX(w[0] * dt), times(rotY(w[1] * dt), rotZ(w[2] * dt))), m);

export const FALL = 1750;
/** Returns how hard it struck the letters, units per second. */
export function stepCrumb(c: Crumb, floor: Floor, u: number, dt: number): number {
  c.age += dt;
  if (c.twist) {
    const by = Math.sign(c.twist) * Math.min(Math.abs(c.twist), 9 * dt);
    c.twist -= by;
    c.turn = turnBy(c.turn, [by * 0.35, by * 0.9, by * 0.25], 1);
  }
  // What fell from its mouth is gone after a while.
  if (c.fleck && c.state === "lies" && c.age > 4) c.r = Math.max(0, c.r - 2 * dt);
  if (c.state !== "air") return 0;
  c.v[1] -= FALL * u * dt;
  c.at = [c.at[0] + c.v[0] * dt, c.at[1] + c.v[1] * dt, c.at[2] + c.v[2] * dt];
  c.turn = turnBy(c.turn, c.spin, dt);
  const ground = floor.under(c.at[0], c.at[1], c.at[2]) + c.r * 0.78 * u;
  if (c.at[1] > ground || c.v[1] > 0) return 0;
  const hard = -c.v[1] / u;
  c.at[1] = ground;
  // Bread is light and dull: one small hop, a wobble, and it lies.
  if (hard < 95) {
    c.state = "lies";
    c.age = 0;
    c.v = [0, 0, 0];
    return hard;
  }
  // The hop ends on a letter too, never in a gap or past the last one.
  const hop = (0.48 * hard) / FALL;
  const next = c.at[0] + c.v[0] * 0.45 * hop;
  const on = c.fleck ? next : floor.hold(clamp(next, floor.left + 6 * u, floor.right - 6 * u))[0];
  c.v = [(on - c.at[0]) / hop, -c.v[1] * 0.24, c.v[2] * 0.4 + (floor.middle(c.at[2]) - c.at[2]) * 2];
  c.spin = [c.spin[0] * 0.5, c.spin[1] * 0.5, c.spin[2] * 0.4 - (c.v[0] / u) * 0.04];
  return hard;
}
/** A piece goes, on the side that is at the mouth (`from`, world direction from its middle). False = that was the last of it. */
export function bite(c: Crumb, from: V3): boolean {
  const m = c.turn;
  const l = len(from) || 1;
  const d: V3 = [(m[0] * from[0] + m[1] * from[1] + m[2] * from[2]) / l, (m[3] * from[0] + m[4] * from[1] + m[5] * from[2]) / l, (m[6] * from[0] + m[7] * from[1] + m[8] * from[2]) / l];
  const i = (c.bitten % 4) * 4;
  c.bites.set([d[0] * 1.18, d[1] * 1.18, d[2] * 1.18, 0.62], i);
  c.bitten++;
  c.r *= 0.82;
  return c.r > CRUMB_R * 0.46;
}
