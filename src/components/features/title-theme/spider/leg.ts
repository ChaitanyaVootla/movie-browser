/** Where a leg's joints are when its hip and its foot are given. Pure. */
import { clamp } from "../kit";
import { add, cross, dot, len, norm, scale, sub, type V3 } from "./vec";

/** Hip, knee, end of the patella, end of the tibia, end of the metatarsus, foot. */
export type Joints = [V3, V3, V3, V3, V3, V3];
export interface SolvedLeg {
  at: Joints;
  /** Sideways out of the leg's plane; every joint is a hinge about it. */
  hinge: V3;
  /** Distance the foot could not be reached by, px. */
  short: number;
}

const KNEE_BEND = 0.42;
const FOOT_BEND = 0.2;
type P2 = [number, number];

/** Two bones joined at a fixed small bend act as one; `lift` = the angle its first part stands off from the straight line. */
function pairUp(a: number, b: number, bend: number): { length: number; lift: number } {
  const length = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(bend));
  return { length, lift: Math.asin(clamp((b * Math.sin(bend)) / length, -1, 1)) };
}
const step = (from: P2, angle: number, l: number): P2 => [from[0] + Math.cos(angle) * l, from[1] + Math.sin(angle) * l];

/**
 * `up` = the way the knees point. The far part stands steep when the foot is near and lies flatter as it
 * reaches out; the thigh and shin fold between it and the hip.
 */
export function solveLeg(hip: V3, foot: V3, up: V3, lengths: readonly number[], size: number, lean: number, forward: V3): SolvedLeg {
  const [femur, patella, tibia, meta, tarsus] = lengths.map((l) => l * size);
  const shin = pairUp(patella, tibia, KNEE_BEND);
  const tip = pairUp(meta, tarsus, FOOT_BEND);
  const reach = femur + shin.length + tip.length;
  const span = sub(foot, hip);
  const rise = dot(span, up);
  const flat = sub(span, scale(up, rise));
  let run = len(flat);
  // A foot straight under the hip has no direction of its own: then the leg opens along `forward`.
  const out = norm(run < size * 0.06 ? add(flat, scale(forward, size * 0.06)) : flat, forward);
  const hingeFlat = norm(cross(out, up), forward);
  // The plane leans over: the knee is no longer straight above the line from hip to foot.
  const high = norm(add(scale(up, Math.cos(lean)), scale(hingeFlat, Math.sin(lean))));
  const hinge = norm(cross(out, high), hingeFlat);
  let y = rise;
  const total = Math.hypot(run, rise);
  const most = reach * 0.985;
  const short = Math.max(0, total - most);
  if (short > 0) {
    run *= most / total;
    y *= most / total;
  }
  const far = clamp(Math.hypot(run, y) / reach, 0, 1);
  const raise = Math.atan2(y + 0.2 * size, Math.max(run, 0.12 * size));
  let steep = 1.42 - 0.95 * clamp((far - 0.35) / 0.6, 0, 1) - 0.85 * clamp(raise, 0, 1.4);
  let ankle: P2 = [0, 0];
  let d = 0;
  for (let i = 0; i < 9; i++) {
    ankle = [run - Math.cos(steep) * tip.length, y + Math.sin(steep) * tip.length];
    d = Math.hypot(ankle[0], ankle[1]);
    if (d > (femur + shin.length) * 0.985) steep -= 0.12;
    else if (d < Math.abs(femur - shin.length) + 0.1 * size) steep -= 0.18;
    else break;
  }
  const c = clamp(d, Math.abs(femur - shin.length) + 1e-3, femur + shin.length - 1e-3);
  const line = Math.atan2(ankle[1], ankle[0]);
  const open = Math.acos(clamp((femur * femur + c * c - shin.length * shin.length) / (2 * femur * c), -1, 1));
  const knee = step([0, 0], line + open, femur);
  const shinWay = Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]);
  const cap = step(knee, shinWay + shin.lift, patella);
  const tipWay = Math.atan2(y - ankle[1], run - ankle[0]);
  const instep = step(ankle, tipWay - tip.lift, meta);
  const place = ([a, b]: P2): V3 => add(hip, add(scale(out, a), scale(high, b)));
  // The leaning plane moves the foot aside by a hair; the last joint always sits exactly on its foothold.
  const drift = short > 0 ? ([0, 0, 0] as V3) : sub(foot, place([run, y]));
  const at = [[0, 0] as P2, knee, cap, ankle, instep, [run, y] as P2].map((p, i) => add(place(p), scale(drift, i / 5))) as Joints;
  return { at, hinge, short };
}
