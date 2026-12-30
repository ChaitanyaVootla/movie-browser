/**
 * One wing as a bird has it: upper arm, forearm and hand, long quills along them, short
 * coverts over their roots. Folded, the hand's quills tuck under the arm's and run down
 * to cross the other wing's. Pure: lengths in wing units, x outward, y up, angles in
 * radians from "outward". The other wing is its mirror.
 */
import { clamp, stepSpring, type Spring } from "../kit";

export type Kind = "primary" | "secondary" | "covert" | "small";
export interface Feather {
  kind: Kind;
  /** 0 shoulder, 1 elbow, 2 wrist, 3 finger tip: where along the bones it grows. */
  at: number;
  /** 0 = lies along the quills it covers, 1 = flat along the bone (the leading edge). */
  cling: number;
  /** Set back from the bone, across it. */
  inset: number;
  length: number;
  /** Its angle folded and spread. */
  folded: number;
  spread: number;
  variant: number;
  /** Its own shade of light, about 0. */
  tone: number;
  /** Follows the arm late: the farther out, the heavier. */
  open: Spring;
  /** Ruffled by a hand or a shrug. */
  ruffle: Spring;
  hz: number;
  /** Neighbours of its row that move with it: painted onto it once, so they cost nothing per frame. */
  mates: Feather[];
}
/** All but the long fingers move in clumps this large: neighbours there turn barely a degree against each other. */
const CLUMP: Record<Kind, number> = { primary: 1, secondary: 1, covert: 2, small: 10 };
const RAD = Math.PI / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ARM = [0.5, 0.7, 0.42];
const FOLDED = [29, 52, -63].map((d) => d * RAD);
const SPREAD = [27, 38, 17].map((d) => d * RAD);
/** An open wing is cupped toward you: its long quills are seen shorter by this much. */
const CUP: Record<Kind, number> = { primary: 0.38, secondary: 0.08, covert: 0, small: 0 };

export interface Bones {
  points: { x: number; y: number }[];
  angles: number[];
}
/** Shoulder, elbow, wrist, finger tip for a spread of 0..1 (a little past 1 is allowed). */
export function bones(spread: number): Bones {
  // It lifts through the middle of the stroke: the wrist leads, the hand opens last.
  const s = clamp(spread, -0.05, 1.12);
  const hand = clamp(s * 1.25 - 0.2, -0.06, 1.1);
  const lift = Math.sin(clamp(s, 0, 1) * Math.PI) * 9 * RAD;
  const angles = [mix(FOLDED[0], SPREAD[0], s) + lift, mix(FOLDED[1], SPREAD[1], s) + lift * 0.5, mix(FOLDED[2], SPREAD[2], hand)];
  const points = [{ x: 0, y: 0 }];
  angles.forEach((a, i) => points.push({ x: points[i].x + Math.cos(a) * ARM[i], y: points[i].y + Math.sin(a) * ARM[i] }));
  return { points, angles };
}
/** Quill angle by place on the arm, so coverts lie along the quills they cover. */
function lie(at: number): [number, number] {
  if (at < 1) return [mix(-93, -96, at) * RAD, mix(-98, -89, at) * RAD];
  if (at < 2) return [mix(-96, -114, at - 1) * RAD, mix(-89, -64, at - 1) * RAD];
  return [mix(-124, -119, at - 2) * RAD, mix(-62, 9, (at - 2) ** 0.92) * RAD];
}

/** The plumage, in painting order: the hand's quills first, the small shoulder feathers last. */
export function createFeathers(rng: () => number): Feather[] {
  const out: Feather[] = [];
  let row = -1;
  const add = (kind: Kind, where: number, inset: number, length: number, cling: number, loose: number, of = -1) => {
    const at = clamp(where, 0, 3);
    const [folded, spread] = lie(at);
    const j = (rng() - 0.5) * loose;
    const f: Feather = { mates: [], kind, at, cling, inset, length: length * (1 + (rng() - 0.5) * (kind === "small" ? 0.36 : 0.11)), folded: folded + j, spread: spread + j, variant: Math.floor(rng() * 4), tone: rng() - 0.5, open: { x: 0, v: 0 }, ruffle: { x: 0, v: 0 }, hz: mix(1.5, 0.82, at / 3) * (0.93 + rng() * 0.14) };
    const lead = out[out.length - 1];
    if (of === row && of >= 0 && lead.mates.length + 1 < CLUMP[kind]) lead.mates.push(f);
    else out.push(f);
    row = of;
  };
  for (let i = 9; i >= 0; i--) {
    const u = i / 9;
    add("primary", 2 + u, 0, mix(1.36, 2.1, u ** 0.8) - (i === 9 ? 0.08 : 0), 0, 0.018);
  }
  for (let i = 9; i >= 0; i--) add("secondary", 1 + i / 10, 0, mix(0.86, 1.12, i / 9), 0, 0.035, 5);
  for (let i = 4; i >= 0; i--) add("secondary", 0.16 + i / 5.6, 0, mix(0.6, 0.84, i / 4), 0, 0.06, 6);
  // One row of long coverts over the roots, one of short ones, then soft down to close the leading edge.
  for (let i = 15; i >= 0; i--) add("covert", 0.14 + (2.7 * i) / 15, 0.02, mix(0.38, 0.52, i / 15), 0.06, 0.06, 0);
  for (let i = 17; i >= 0; i--) add("covert", 0.1 + (2.8 * i) / 17, 0.01, mix(0.25, 0.31, i / 17), 0.16, 0.09, 1);
  for (let i = 29; i >= 0; i--) add("small", 0.03 + (2.88 * (i + rng() - 0.5)) / 30, 0.02 + 0.11 * rng(), 0.25, 0.15 + 0.25 * rng(), 0.7, 2);
  for (let i = 54; i >= 0; i--) add("small", 0.04 + (2.86 * (i + rng() - 0.5)) / 55, 0.015 + 0.08 * rng(), 0.21, 0.45 + 0.25 * rng(), 0.6, 3);
  for (let i = 59; i >= 0; i--) add("small", 0.04 + (2.86 * (i + rng() - 0.5)) / 60, 0.01 + 0.03 * rng(), 0.18, 0.85, 0.24, 4);
  return out;
}

/** Skin and muscle round the joints: how far from a joint the bend begins, in bone lengths. */
const ROUND = 0.49;
/** A point on the arm (0 shoulder .. 3 finger tip) and the direction there. */
export function along(b: Bones, at: number): { x: number; y: number; angle: number } {
  const on = (v: number) => {
    const i = Math.min(2, Math.floor(v));
    return { x: mix(b.points[i].x, b.points[i + 1].x, v - i), y: mix(b.points[i].y, b.points[i + 1].y, v - i) };
  };
  const joint = Math.round(at);
  if (joint < 1 || joint > 2 || Math.abs(at - joint) > ROUND) return { ...on(at), angle: b.angles[Math.min(2, Math.floor(at))] };
  const [p, q, r] = [on(joint - ROUND), b.points[joint], on(joint + ROUND)];
  const u = (at - joint + ROUND) / (2 * ROUND);
  const [dx, dy] = [mix(q.x - p.x, r.x - q.x, u), mix(q.y - p.y, r.y - q.y, u)];
  return { x: mix(mix(p.x, q.x, u), mix(q.x, r.x, u), u), y: mix(mix(p.y, q.y, u), mix(q.y, r.y, u), u), angle: Math.atan2(dy, dx) };
}
/** The whole bird draws back as it opens: folded it can be larger than an open one has room for. */
export const DRAW_BACK = 0.13;
export const scaleOf = (spread: number) => 1 - DRAW_BACK * clamp(spread, 0, 1.12);
/** How long a feather looks at its present spread. */
export const seen = (f: Feather) => 1 - CUP[f.kind] * clamp(f.open.x, 0, 1.1);
/** Root of a feather and its angle, before any ruffle. */
export function place(f: Feather, b: Bones): { x: number; y: number; angle: number } {
  const p = along(b, f.at);
  return { x: p.x + Math.sin(p.angle) * f.inset, y: p.y - Math.cos(p.angle) * f.inset, angle: mix(mix(f.folded, f.spread, f.open.x), p.angle, f.cling) };
}

export interface Wings {
  sides: [Feather[], Feather[]];
  arm: Spring;
  /** Seconds since the click; -1 = folded and quiet. */
  t: number;
  /** What the last step moved: the arm or the fan, and each side's ruffled feathers. */
  arms: boolean;
  ruffled: [boolean, boolean];
}
export const createWings = (rng: () => number): Wings => ({ sides: [createFeathers(rng), createFeathers(rng)], arm: { x: 0, v: 0 }, t: -1, arms: false, ruffled: [false, false] });
export const HOLD_S = 2.3;

export function unfold(w: Wings): boolean {
  if (w.t >= 0) return false;
  w.t = 0;
  // A bird sinks a little before it opens.
  w.arm.v = -0.35;
  return true;
}
/** One step; true while anything moves. */
export function stepWings(w: Wings, dt: number, wide = 1): boolean {
  if (w.t >= 0) w.t += dt;
  const out = w.t >= 0.14 && w.t < HOLD_S;
  stepSpring(w.arm, out ? wide : 0, dt, out ? 0.72 : 0.46, out ? 0.62 : 0.88);
  const armMoves = Math.abs(w.arm.x - (out ? wide : 0)) > 0.003 || Math.abs(w.arm.v) > 0.014;
  let fan = false;
  w.sides.forEach((side, i) => {
    w.ruffled[i] = false;
    for (const f of side) {
      // Air resistance: the vanes trail the arm, more so toward the tip.
      if (armMoves || w.arms) {
        stepSpring(f.open, w.arm.x - w.arm.v * 0.05 * f.at, dt, f.hz * 1.6, 0.62);
        if (Math.abs(f.open.v) > 0.03) fan = true;
      }
      if (f.ruffle.x === 0 && f.ruffle.v === 0) continue;
      stepSpring(f.ruffle, 0, dt, f.kind === "small" ? 2.6 : f.hz * 1.7, 0.36);
      if (Math.abs(f.ruffle.x) > 0.006 || Math.abs(f.ruffle.v) > 0.09) w.ruffled[i] = true;
      else f.ruffle.x = f.ruffle.v = 0;
    }
  });
  w.arms = armMoves || fan;
  const moving = w.arms || w.ruffled[0] || w.ruffled[1];
  if (w.t > HOLD_S && !w.arms) w.t = -1;
  return moving || (w.t >= 0 && w.t < HOLD_S);
}
/** Pushes one feather (radians per second). */
export function ruffle(f: Feather, push: number): void {
  f.ruffle.v = clamp(f.ruffle.v + push, -5, 5);
}
