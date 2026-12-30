/** The guitar on its two bungee cords: a rigid body and two springs that only pull. Pure; px, y down. */
import { clamp, stepSpring, type Point, type Spring } from "../kit";

export interface RigShape {
  /** Where the cords are tied above the hero, and their hooks on the guitar, both from its resting centre. */
  ties: readonly [Point, Point];
  hooks: readonly [Point, Point];
  /** The mouth's direction and place, for the recoil. */
  mouth: Point;
}
export interface Rig {
  x: Spring;
  y: Spring;
  a: Spring;
  /** Twist about the vertical and nod, radians. */
  yaw: Spring;
  pitch: Spring;
}
export const createRig = (): Rig => ({ x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, a: { x: 0, v: 0 }, yaw: { x: 0, v: 0 }, pitch: { x: 0, v: 0 } });

/** Cord stiffness (1/s^2 per unit mass) and the share of the weight each carries at rest. */
const STIFF = 34;
const TENSION = 520;

export function hookAt(shape: RigShape, i: 0 | 1, x: number, y: number, a: number): Point {
  const h = shape.hooks[i];
  return { x: x + h.x * Math.cos(a) - h.y * Math.sin(a), y: y + h.x * Math.sin(a) + h.y * Math.cos(a) };
}
function pull(shape: RigShape, x: number, y: number, a: number): { fx: number; fy: number; tq: number } {
  let [fx, fy, tq] = [0, 0, 0];
  for (const i of [0, 1] as const) {
    const t = shape.ties[i];
    const h = hookAt(shape, i, x, y, a);
    const rest = Math.hypot(t.x - shape.hooks[i].x, t.y - shape.hooks[i].y);
    const len = Math.hypot(t.x - h.x, t.y - h.y) || 1;
    const f = Math.max(0, TENSION + STIFF * (len - rest)) / len;
    const [px, py] = [(t.x - h.x) * f, (t.y - h.y) * f];
    fx += px;
    fy += py;
    tq += (h.x - x) * py - (h.y - y) * px;
  }
  return { fx, fy, tq };
}
export interface Push {
  fx: number;
  fy: number;
  /** Angular push, rad/s^2. */
  spin: number;
}
/** The kick of the flame (`level`) and the lean of the wind (`lean` 0..1) on a guitar `k` times the size it was tuned at. */
export function shove(level: number, lean: number, clock: number, k: number): Push {
  const kick = Math.min(1.15, level);
  return {
    fx: -k * (kick * (370 + 210 * Math.sin(clock * 31)) + lean * 150),
    fy: k * kick * (170 + 300 * Math.sin(clock * 23 + 1)),
    spin: kick * (2.6 + 2.8 * Math.sin(clock * 19)) + lean * 0.75 * Math.sin(clock * 2.3),
  };
}
/** One step; gravity is whatever balances the cords at rest. True while it moves enough to see. */
export function stepRig(r: Rig, shape: RigShape, dt: number, push: Push | null): boolean {
  const rest = pull(shape, 0, 0, 0);
  const inertia = Math.max(1, (shape.hooks[1].x - shape.hooks[0].x) ** 2 * 0.42);
  let left = clamp(dt, 0, 0.1);
  while (left > 0) {
    const h = Math.min(left, 1 / 180);
    const f = pull(shape, r.x.x, r.y.x, r.a.x);
    r.x.v += (f.fx - rest.fx + (push?.fx ?? 0) - 0.55 * r.x.v) * h;
    r.y.v += (f.fy - rest.fy + (push?.fy ?? 0) - 0.85 * r.y.v) * h;
    r.a.v += ((f.tq - rest.tq) / inertia + (push?.spin ?? 0) - 1.1 * r.a.v) * h;
    r.x.x += r.x.v * h;
    r.y.x += r.y.v * h;
    r.a.x = clamp(r.a.x + r.a.v * h, -0.6, 0.6);
    left -= h;
  }
  stepSpring(r.yaw, 0, dt, 0.5, 0.13);
  stepSpring(r.pitch, 0, dt, 0.8, 0.2);
  r.yaw.x = clamp(r.yaw.x, -0.62, 0.62);
  return Math.abs(r.x.x) + Math.abs(r.y.x) > 0.35 || Math.abs(r.x.v) + Math.abs(r.y.v) > 2 || Math.abs(r.a.x) > 0.003 || Math.abs(r.a.v) > 0.02 || Math.abs(r.yaw.x) > 0.008 || Math.abs(r.yaw.v) > 0.03;
}
