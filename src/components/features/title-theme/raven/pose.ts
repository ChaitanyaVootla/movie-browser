/**
 * One picture of the raven as plain numbers: everything the body, the wings and
 * the legs need. Behaviours only write poses, `rig.ts` turns one into geometry,
 * `mixPose` crossfades two. Lengths in standing heights, angles in radians.
 */
import { unwind } from "./vec";

export interface WingPose {
  /** The arm's lift over the body's plane: +1.3 straight up, 0 flat out, FOLDED.stroke against the flank. */
  stroke: number;
  /** + reaches forward. */
  sweep: number;
  /** + lifts the leading edge. */
  twist: number;
  /** 0 = stretched, 1 = folded like a pocket rule (elbow and wrist). */
  flex: number;
  /** The hand's own lift over the arm. */
  hand: number;
  /** How far the long feathers bow, + tips up (loaded in the downstroke). */
  bend: number;
  /** 0 = feathers stacked, 1 = the fan open to the fingertips. */
  spread: number;
}

export interface Pose {
  /** Middle of the trunk. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** Middle of the head, and where the bill points. Free of the trunk: a bird keeps its head still while the body moves. */
  hx: number;
  hy: number;
  hz: number;
  hyaw: number;
  hpitch: number;
  hroll: number;
  gape: number;
  /** The pale third eyelid, 0..1. */
  blink: number;
  /** Eyes gone white, 0..1. */
  white: number;
  /** All feathers raised, 0..1. */
  ruffle: number;
  /** Throat feathers raised, 0..1. */
  hackle: number;
  tailPitch: number;
  tailYaw: number;
  /** 0 = closed, 1 = fanned. */
  tailFan: number;
  /** Feet (left, right) and how far the toes are curled. */
  lx: number;
  ly: number;
  lz: number;
  rx: number;
  ry: number;
  rz: number;
  /** The way the toes point, their dip (0 = level, on a perch), and 0 = open claw, 1 = gripping. */
  toes: number;
  claw: number;
  grip: number;
  left: WingPose;
  right: WingPose;
}

export const FOLDED: Readonly<WingPose> = { stroke: -1.08, sweep: 0, twist: 0, flex: 1, hand: 0, bend: 0, spread: 0 };

const TURNS = new Set<string>(["yaw", "hyaw", "toes", "roll", "hroll"]);

function mixNumbers<T extends object>(a: T, b: T, k: number): T {
  const out = { ...a } as Record<string, unknown>;
  const [from, to] = [a as Record<string, unknown>, b as Record<string, unknown>];
  for (const key of Object.keys(out)) {
    const [p, q] = [from[key], to[key]];
    if (typeof p === "number" && typeof q === "number") out[key] = p + ((TURNS.has(key) ? unwind(q, p) : q) - p) * k;
  }
  return out as T;
}

export const mixWing = (a: WingPose, b: WingPose, k: number): WingPose => mixNumbers(a, b, k);

export function mixPose(a: Pose, b: Pose, k: number): Pose {
  if (k <= 0) return a;
  if (k >= 1) return b;
  return { ...mixNumbers(a, b, k), left: mixWing(a.left, b.left, k), right: mixWing(a.right, b.right, k) };
}

/** Standing at ease, looking along `yaw`, feet at the origin. */
export function standing(yaw: number): Pose {
  const [c, s] = [Math.cos(yaw), -Math.sin(yaw)];
  const stance = 0.075;
  return {
    x: -0.035 * c, y: 0.455, z: -0.035 * s, yaw, pitch: 0.8, roll: 0,
    hx: 0.215 * c, hy: 0.815, hz: 0.215 * s, hyaw: yaw, hpitch: -0.08, hroll: 0,
    gape: 0, blink: 0, white: 0, ruffle: 0, hackle: 0,
    tailPitch: 0.02, tailYaw: 0, tailFan: 0,
    // Its right side is (sin yaw, 0, cos yaw).
    lx: -s * -stance - 0.012 * c, ly: 0, lz: -stance * c - 0.012 * s,
    rx: -s * stance - 0.012 * c, ry: 0, rz: stance * c - 0.012 * s,
    toes: yaw, claw: 0, grip: 0.8,
    left: { ...FOLDED }, right: { ...FOLDED },
  };
}
