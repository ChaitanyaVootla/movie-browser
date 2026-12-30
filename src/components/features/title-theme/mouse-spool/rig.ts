/** The mouse as a body that is carried by its feet: a handful of numbers with their speeds, four footholds, and what follows by itself. Pure. */
import { clamp } from "../kit";
import { readTrack, type Track } from "./curve";
import type { Floor } from "./ground";
import { spineOf, strain, tailRoot, type Spine } from "./pose";
import { createTail, stepTail, type Tail } from "./tail";
import type { V3 } from "./vec";

/**
 * What moves: hips and chest (world px), headings of hips, chest and head, pitch of chest, neck and head, tilt of the head,
 * ears (1 = laid back), the two paws off the floor (0..1), paws at the mouth, paws washing, and how high the tail is carried.
 */
export const CH = {
  px: 0, py: 1, pz: 2, cx: 3, cy: 4, cz: 5, yp: 6, yc: 7, yh: 8, cp: 9, np: 10, hp: 11, tilt: 12, ears: 13, left: 14, right: 15, grip: 16, wash: 17, lift: 18,
} as const;
export type Channel = keyof typeof CH;
export const CHANNELS = 19;

export interface Foot {
  /** The place on the floor under the ball of the foot, world. While it stands this never changes. */
  at: V3;
  yaw: number;
  /** Slope of what it stands on: -PI/2 = a wall it goes down. */
  lean: number;
  /** How far the heel is off (the leg may lift it more). */
  tip: number;
  up: boolean;
  /** How much it bears, 0 in the air .. 1. */
  bears: number;
  from: V3;
  fromYaw: number;
  fromLean: number;
}
export interface Swing {
  foot: 0 | 1 | 2 | 3;
  t0: number;
  t1: number;
  to: V3;
  yaw: number;
  lean?: number;
  /** Height of the arc, px. */
  high: number;
  /** Most the toes hang on the way. */
  flex?: number;
  /** Ends in the air: the next move goes on with it. */
  air?: boolean;
}
export interface Move {
  name: string;
  dur: number;
  tracks: readonly (readonly [number, Track])[];
  swings: readonly Swing[];
}
export interface Rig {
  /** px per unit. */
  u: number;
  headSize: number;
  v: Float64Array;
  d: Float64Array;
  feet: [Foot, Foot, Foot, Foot];
  move: Move | null;
  /** How far the feet drag hips and chest from where the move wants them. */
  drag: Float64Array;
  t: number;
  time: number;
  spine: Spine;
  tail: Tail;
  /** Seconds of sniffing left. */
  sniffs: number;
  sniff: number;
  nose: number;
  nod: number;
  whisk: number;
  ear: [number, number];
  earSpeed: [number, number];
  /** Quick breath: depth now, and how out of breath it is (0..1). */
  breath: number;
  winded: number;
  /** Where the washing stroke is, radians. */
  scrub: number;
  /** The paws as they turn what they hold. */
  fidget: [number, number];
  /** Raised coat 0..1, and how fast it chews 0..1. */
  wild: number;
  chew: number;
}
const pair = [0, 0] as [number, number];

export function createRig(u: number, headSize = 1): Rig {
  const foot = (): Foot => ({ at: [0, 0, 0], yaw: 0, lean: 0, tip: 0, up: false, bears: 1, from: [0, 0, 0], fromYaw: 0, fromLean: 0 });
  const v = new Float64Array(CHANNELS);
  v[CH.cx] = 18 * u;
  v[CH.cy] = v[CH.py] = 18 * u;
  return {
    u, headSize, v, d: new Float64Array(CHANNELS), feet: [foot(), foot(), foot(), foot()], move: null, drag: new Float64Array(6), t: 0, time: 0, spine: spineOf(v, u), tail: createTail(),
    sniffs: 0, sniff: 0, nose: 0, nod: 0, whisk: 0, ear: [0, 0], earSpeed: [0, 0], breath: 0, winded: 0, scrub: 0, fidget: [0, 0], wild: 0, chew: 0,
  };
}

export function begin(r: Rig, move: Move): void {
  r.move = move;
  r.t = 0;
  r.d.fill(0);
  // It starts from where it is, and that is where its feet had it.
  r.drag.fill(0);
}
const smooth = (k: number) => k * k * (3 - 2 * k);

function swing(r: Rig, s: Swing, before: number): void {
  if (r.t < s.t0 || before > s.t1) return;
  const f = r.feet[s.foot];
  if (before <= s.t0) {
    f.from = [...f.at];
    f.fromYaw = f.yaw;
    f.fromLean = f.lean;
    f.up = true;
  }
  const k = Math.min(1, (r.t - s.t0) / Math.max(1e-4, s.t1 - s.t0));
  if (k >= 1 && !s.air) {
    f.at = [...s.to];
    f.yaw = s.yaw;
    f.lean = s.lean ?? 0;
    f.tip = 0;
    f.up = false;
    f.bears = 1;
    return;
  }
  const e = smooth(k);
  f.bears = s.air ? 0 : smooth(clamp(k * 2.2 - 1.2, 0, 1));
  // Up first when it has to go over an edge, down last.
  const rise = s.to[1] - f.from[1];
  const ey = rise > 0 ? smooth(Math.min(1, k * 1.7)) : smooth(Math.max(0, k * 1.7 - 0.7));
  f.at = [f.from[0] + (s.to[0] - f.from[0]) * e, f.from[1] + rise * ey + s.high * 4 * k * (1 - k), f.from[2] + (s.to[2] - f.from[2]) * e];
  f.yaw = f.fromYaw + (s.yaw - f.fromYaw) * e;
  f.lean = f.fromLean + ((s.lean ?? 0) - f.fromLean) * e;
  f.tip = (s.flex ?? 0.7) * Math.sin(Math.PI * Math.min(1, k * 1.1 + 0.06)) * (k < 0.92 ? 1 : (1 - k) / 0.08);
}

export function stepRig(r: Rig, floor: Floor, dt: number): void {
  r.time += dt;
  const was = r.d[CH.cy] / r.u + 14 * r.d[CH.hp];
  if (r.move) {
    const before = r.t === 0 ? -1 : r.t;
    r.t += dt;
    for (const [c, k] of r.move.tracks) {
      readTrack(k, r.t, pair);
      r.v[c] = pair[0];
      r.d[c] = pair[1];
    }
    for (const s of r.move.swings) swing(r, s, before);
    const calm = Math.exp(-dt * 11);
    for (let c = 0; c < 6; c++) r.v[c] += r.drag[c] *= calm;
    strain(r);
    if (r.t >= r.move.dur) r.move = null;
  } else r.d.fill(0);
  const quick = Math.hypot(r.d[CH.px], r.d[CH.cx]) / r.u;
  r.winded += ((quick > 60 ? 1 : 0) - r.winded) * (1 - Math.exp(-dt * (quick > 60 ? 2.5 : 0.35)));
  // A mouse breathes some three times a second, faster and deeper after a run.
  r.breath = (0.014 + 0.02 * r.winded) * Math.sin(r.time * Math.PI * 2 * (3.1 + 1.6 * r.winded));
  r.sniffs = Math.max(0, r.sniffs - dt);
  r.sniff += ((r.sniffs > 0 ? 1 : 0) - r.sniff) * (1 - Math.exp(-dt * 14));
  if (r.sniff < 0.004) r.sniff = 0;
  const beat = r.time * Math.PI * 2 * 7.6;
  r.nose = r.sniff * 0.13 * Math.sin(beat) + r.chew * 0.11 * Math.sin(r.time * Math.PI * 2 * 5.6);
  // The head goes with the paws when it washes.
  r.nod = r.sniff * 0.035 * Math.sin(beat * 0.5 + 0.6) + r.chew * 0.03 * Math.sin(r.time * Math.PI * 2 * 5.6 + 0.8) - r.v[CH.wash] * 0.13 * Math.cos(r.scrub);
  r.whisk = r.sniff * 0.34 * Math.sin(beat - 0.9) - 0.25 * clamp(quick / 300, 0, 1);
  // Thin ears lag behind the head.
  const kick = clamp(r.d[CH.cy] / r.u + 14 * r.d[CH.hp] - was, -80, 80);
  for (const s of [0, 1] as const) {
    r.earSpeed[s] += kick * 0.05 + (-900 * r.ear[s] - 26 * r.earSpeed[s]) * dt;
    r.ear[s] = clamp(r.ear[s] + r.earSpeed[s] * dt, -0.5, 0.7);
    r.fidget[s] *= Math.exp(-dt * 9);
  }
  if (r.v[CH.wash] > 0.01) r.scrub += dt * Math.PI * 2 * 4.6;
  r.spine = spineOf(r.v, r.u);
  const { pelvis, loin, chest } = r.spine;
  stepTail(r.tail, tailRoot(r.spine, r.u), r.v[CH.yp], r.v[CH.lift], [[pelvis, 12 * r.u], [loin, 11 * r.u], [chest, 9 * r.u]], floor, r.u, dt);
}
/** Whether anything but its breath still moves. */
export const stirs = (r: Rig): boolean => !!r.move || r.sniff > 0 || r.tail.speed > 3 * r.u || Math.abs(r.earSpeed[0]) + Math.abs(r.earSpeed[1]) > 0.25;
export const flick = (r: Rig, side: 0 | 1, by = 9): void => {
  r.earSpeed[side] += by;
};
