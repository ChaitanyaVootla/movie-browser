/** Where beam and axe are, and how the axe flies. World units as in the shader: x along the beam, y up, z towards us. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";

export type V3 = [x: number, y: number, z: number];
export interface Place {
  /** The middle of the beam's top where the axe stands, css px, and the px of one unit. */
  x: number;
  y: number;
  unit: number;
  /** The beam: how thick, half its depth, where its near end is. */
  beam: V3;
}

/** Measured on this still: the beam's end stops before his cloak, the handle before his collar. */
export function placeAxe(s: Pick<SurfaceScene, "still" | "width" | "height">): Place {
  const { still, width, height } = s;
  if (still.left >= 1) return { x: still.left + 0.125 * still.width, y: still.top + 0.624 * still.height, unit: 0.3 * still.height, beam: [1.5, 0.66, 0.68] };
  if (width >= 600) return { x: width * 0.76, y: height * 0.92, unit: height * 0.125, beam: [1.5, 0.72, 9] };
  return { x: width * 0.17, y: still.top + still.height * 0.875, unit: still.height * 0.215, beam: [7, 0.72, 12] };
}

export const DIST = 9;
export const EYE = [-0.3, -0.235] as const;
const YAW = -0.26;
export const YAWED = [Math.cos(YAW), Math.sin(YAW)] as const;
/** How it leans in the wood, and the point of its own body that is where it bites. */
export const LEAN = 0.4;
const BITE = [0.05, -0.72] as const;
/** What it turns about in the air: close to its head. */
const HEAVY = [0.25, -0.2] as const;
export const seam = (x: number) => 0.1 + 0.05 * Math.sin(x * 1.7 + 0.6) + 0.022 * Math.sin(x * 5.3 + 1) + 0.008 * Math.sin(x * 17);

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const long = Math.hypot(EYE[0], EYE[1], 1);
const F: V3 = [EYE[0] / long, EYE[1] / long, -1 / long];
const flat = Math.hypot(F[2], F[0]);
const R: V3 = [-F[2] / flat, 0, F[0] / flat];
const U: V3 = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];

/** World to css px. */
export function toScreen(p: Place, v: V3): { x: number; y: number } {
  const deep = (dot(v, F) + DIST) / DIST;
  return { x: p.x + (dot(v, R) / deep) * p.unit, y: p.y - (dot(v, U) / deep) * p.unit };
}
/** Css px to the plane axis = at (1: the beam's top, 2: a plane that faces us). */
export function toWorld(p: Place, x: number, y: number, axis: 1 | 2, at: number): V3 {
  const [a, b] = [(x - p.x) / p.unit, (y - p.y) / p.unit];
  const d = [0, 1, 2].map((i) => F[i] * DIST + R[i] * a - U[i] * b) as V3;
  const t = (at + F[axis] * DIST) / (Math.abs(d[axis]) < 1e-4 ? -1e-4 : d[axis]);
  return [0, 1, 2].map((i) => -F[i] * DIST + d[i] * t) as V3;
}
/** A point of the axe's body in the world, seen from its origin. */
export function turned(lean: number, x: number, y: number): V3 {
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const along = c * x - s * y;
  return [along * YAWED[0], s * x + c * y, -along * YAWED[1]];
}
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** The origin of an axe that sits in the wood at `x`, leaning so. */
export const inWood = (x: number, lean: number, apart = 0, deep = 0.05): V3 => minus([x, -deep, seam(x) - apart], turned(lean, BITE[0], BITE[1]));
/** The origin when a hand holds it at `grip` along the handle. */
export const inHand = (hand: V3, lean: number, grip: number): V3 => minus(hand, turned(lean, grip, 0));

export interface Pose {
  at: V3;
  lean: number;
}
/** From one pose to another in `seconds`, up by `high`, end over end `turns` times. */
export class Flight {
  private t = 0;
  private from: V3;
  private to: V3;
  constructor(private readonly a: Pose, private readonly b: Pose, private readonly seconds: number, private readonly high: number, private readonly turns: number, private readonly ease: (k: number) => number = (k) => k) {
    const off = (p: Pose) => turned(p.lean, HEAVY[0], HEAVY[1]).map((v, i) => v + p.at[i]) as V3;
    this.from = off(a);
    this.to = off(b);
  }
  step(dt: number): Pose & { done: boolean } {
    this.t = Math.min(1, this.t + dt / this.seconds);
    if (this.t >= 1) return { ...this.b, done: true };
    const k = this.ease(this.t);
    const lean = this.a.lean + (this.b.lean + Math.PI * 2 * this.turns - this.a.lean) * k;
    const mid = this.from.map((v, i) => v + (this.to[i] - v) * k) as V3;
    mid[1] += this.high * 4 * k * (1 - k);
    return { at: minus(mid, turned(lean, HEAVY[0], HEAVY[1])), lean, done: false };
  }
}

/** Where it can bite: on the page, not at the very end of the beam. */
export function reach(p: Place, width: number): [from: number, to: number] {
  return [toWorld(p, Math.min(70, width * 0.12), p.y, 2, 0.1)[0], Math.min(p.beam[2] - 0.5, toWorld(p, width - p.unit * 2, p.y, 2, 0.1)[0])];
}
export const within = (x: number, [a, b]: [number, number]) => clamp(x, a, b);
