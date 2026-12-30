/**
 * The second click: the cape streams round him, gathers small and far over the burning sky behind his shoulder, turns, and
 * comes at the lens. A tube of bats flies past us on all sides; what is left open in it is his face. Pure: a place for every
 * moment, no forces, so it is on time to the frame.
 */
import { clamp, lerp, smoothstep } from "../kit";
import type { V2, V3 } from "./skeleton";

/** Seconds after the click: all have left him, the middle of the swarm is at the lens, the first come back to him. */
export const RUSH = { out: 0.6, join: 0.95, pass: 3, back: 3.2, backSpread: 0.6 };
/** Half the time it takes all of them to pass. */
const SPREAD = 0.17;
/** How far off they gather, and how fast they come (px, px/s; the lens is 1000 px in front of the picture). */
const FAR = 5200;
const SPEED = 4600;
export const LENS = 1000;

export interface RushPlan {
  /** On the screen: the bright cloud behind him, and what the tube leaves open. */
  sky: V2;
  gap: V2;
  /** Radius of the tube when it reaches us, and of the swarm far off on the screen. */
  tube: number;
  ball: number;
}
/** A bat's own numbers: angle, distance from the middle 0..1, a little earlier or later -1..1. */
export interface RushSeat {
  spin: number;
  ring: number;
  lane: number;
}

/** 0 far off over the cloud .. 1 at the lens, by its distance (1 = the picture's plane). */
const closeness = (w: number): number => smoothstep(3.7, 1.1, w);
/** Where on the screen the middle of the swarm is at that distance. */
export function rushMiddle(plan: RushPlan, w: number, out: [number, number]): void {
  const near = closeness(w);
  out[0] = lerp(plan.sky[0], plan.gap[0], near);
  out[1] = lerp(plan.sky[1], plan.gap[1], near);
}

/** Its place on the screen and its distance to the lens at `t`; false once it is past us. */
export function rushAt(plan: RushPlan, seat: RushSeat, t: number, out: V3): boolean {
  // The outer ones first: the last to pass are those round the gap.
  const left = RUSH.pass + (seat.lane * 0.35 + 0.65 * (1 - 2 * seat.ring)) * SPREAD - t;
  if (left < 0.012) return false;
  // Far off the queue breathes; at the lens it is on time.
  const far = FAR * Math.tanh((SPEED * left) / FAR) * (left < 0.3 ? 1 : 1 + 0.06 * Math.sin(seat.spin * 3 + t * 2.2) * smoothstep(0.3, 1.2, left));
  const w = far / LENS;
  const near = closeness(w);
  const a = seat.spin + t * 2.3;
  // A full disc far off; it opens to a tube on the way.
  const hole = 0.5 * near;
  const r = lerp(plan.ball * 4.6, plan.tube, near) * Math.sqrt(lerp(hole * hole, 1, seat.ring)) * (1 + 0.16 * Math.sin(seat.spin * 5 + seat.lane * 9));
  out[0] = lerp(plan.sky[0], plan.gap[0], near) + (Math.cos(a) * r * 1.3) / w;
  out[1] = lerp(plan.sky[1], plan.gap[1], near) + (Math.sin(a) * r) / w;
  out[2] = far;
  return true;
}

/** From where it left (on the screen, in the picture's plane) round him to its seat: `k` 0..1. */
export function rushJoin(plan: RushPlan, from: V2, k: number, wide: number, out: V3): void {
  const e = smoothstep(0, 1, k);
  const arc = Math.sin(Math.PI * clamp(k, 0, 1));
  // Round his nearer side, not through him; and only out there away from us.
  const side = from[0] > lerp(plan.gap[0], plan.sky[0], 0.62) ? 1 : -1;
  out[0] = lerp(from[0], out[0], e) + arc * side * wide;
  out[1] = lerp(from[1], out[1], e) - arc * wide * (side > 0 ? 0.05 : 0.4);
  out[2] = lerp(LENS - 40, out[2], smoothstep(0.4, 1, k));
}

/** How dark the wings make it, 0..1: a quarter of a second of night. Then the gap tears open: how much wider it is. */
export const rushDark = (t: number): number => smoothstep(RUSH.pass - 0.3, RUSH.pass - 0.15, t) * (1 - smoothstep(RUSH.pass + 0.06, RUSH.pass + 0.24, t));
export const rushOpen = (t: number): number => 1 + 3.5 * smoothstep(RUSH.pass + 0.04, RUSH.pass + 0.3, t) ** 2;
