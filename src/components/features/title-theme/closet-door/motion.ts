/** What the door does: shy with a pointer; on a click it opens, slams, and the rail takes it for a ride. Pure state; angles in radians. */
import { clamp, smoothstep, springAtRest, stepSpring, type Spring } from "../kit";

export interface Door {
  open: Spring;
  /** The knob's turn. */
  knob: Spring;
  /** 0..1, the room behind: only there while the door is live. */
  light: number;
  /** 0..1, the red lamp. */
  lamp: number;
  /** Seconds since the click; null = nobody asked. */
  show: number | null;
  /** The crack it opens for a pointer near it. */
  peep: number;
}
/** What just happened, for the dust. */
export type Beat = "slam" | "creak" | null;
export const WIDE = 1.12;
const SHUT_AT = 3.5;
/** The rail pulls away this long after the click, and has it back RIDE later. */
export const LEAVES = 4.6;
export const RIDE = 4.9;

export const createDoor = (): Door => ({ open: { x: 0, v: 0 }, knob: { x: 0, v: 0 }, light: 0, lamp: 0, show: null, peep: 0 });

export function knock(d: Door): boolean {
  if (d.show !== null) return false;
  d.show = 0;
  d.peep = 0;
  return true;
}
/** Where the hoist has it: `away` 0 = home, 1 = gone out of the picture; `up` 0..1 how far it is winched up. */
export function rideAt(show: number | null): { away: number; up: number } {
  const t = show === null ? -1 : show - LEAVES;
  if (t <= 0 || t >= RIDE) return { away: 0, up: 0 };
  const up = smoothstep(0, 0.7, t) * (1 - smoothstep(RIDE - 0.9, RIDE, t));
  if (t < 2.1) return { away: clamp((t - 0.45) / 1.65, 0, 1) ** 2, up };
  if (t < 2.5) return { away: 1, up };
  // It comes in fast and is braked.
  return { away: (1 - clamp((t - 2.5) / 1.75, 0, 1)) ** 2, up };
}
/** `near` 0..1: how close the pointer is. It dares a crack at a little distance and closes when you come right up to it. */
export const peepFor = (near: number): number => 0.26 * smoothstep(0.02, 0.4, near) * (1 - smoothstep(0.88, 0.98, near));

/** The angle it wants, `t` seconds after the click: a crack, a pause to look at you, then wide. */
export function wants(t: number): number {
  if (t < 0.22) return 0;
  if (t < 0.95) return 0.16;
  return t < SHUT_AT ? WIDE : -0.05;
}
export function stepDoor(d: Door, dt: number): { moving: boolean; beat: Beat } {
  let beat: Beat = null;
  if (d.show !== null) {
    const before = d.show;
    d.show += dt;
    if (before < 0.95 && d.show >= 0.95) beat = "creak";
  }
  const to = d.show !== null ? wants(d.show) : d.peep;
  const shutting = d.show !== null && d.show >= SHUT_AT;
  // Old hinges: it opens slowly, but a draught shuts it.
  stepSpring(d.open, to, dt, shutting ? 0.95 : d.show !== null && d.show > 0.95 ? 0.52 : 0.8, shutting ? 0.5 : 0.95);
  if (d.open.x < 0) {
    if (d.open.v < -0.9) beat = "slam";
    d.open.x = 0;
    d.open.v = d.open.v < -0.9 ? -d.open.v * 0.09 : 0;
  }
  stepSpring(d.knob, d.show !== null && d.show < 0.8 ? 0.9 : d.peep > 0.02 ? 0.35 : 0, dt, 2.2, 0.6);
  const glow = d.show !== null && d.show < SHUT_AT + 0.6 ? 0.55 + 0.45 * smoothstep(0.02, 0.5, d.open.x) : smoothstep(0, 0.12, d.open.x) * 0.75;
  d.light += (glow - d.light) * (1 - Math.exp(-dt * 7));
  d.lamp = lampAt(d.show);
  if (d.show !== null && d.show > LEAVES + RIDE) d.show = null;
  const moving = d.show !== null || !springAtRest(d.open, to, 0.002) || !springAtRest(d.knob, d.peep > 0.02 ? 0.35 : 0, 0.004) || Math.abs(glow - d.light) > 0.004;
  return { moving, beat };
}
/** An old bulb: it stutters on, burns while the door is live and dies slowly. */
export function lampAt(show: number | null): number {
  if (show === null || show > SHUT_AT + 1.4) return 0;
  if (show < 0.3) return show < 0.07 || (show > 0.13 && show < 0.19) ? 0.75 : 0.12;
  return smoothstep(0.3, 0.42, show) * (1 - smoothstep(SHUT_AT + 0.7, SHUT_AT + 1.4, show));
}
