/** The torch in the hand (pure): where it points, how it lags, how tight the beam is. */
import { clamp, smoothstep, type Point } from "../kit";
import { beamWidth, hallDepth, rayAt, torchFrom, type Scene, type Vec } from "./layout";

export interface Torch {
  at: Point;
  v: Point;
  depth: number;
  /** 0 wide .. 1 held tight. */
  tight: number;
}

export const createTorch = (at: Point): Torch => ({ at: { ...at }, v: { x: 0, y: 0 }, depth: 1.2, tight: 0 });

/** Weighty but quick: it is on its way in the same frame and there after about a quarter of a second. Returns whether it still moves. */
export function stepTorch(t: Torch, to: Point, tight: number, dt: number, stiff = 210): boolean {
  const damp = 2 * Math.sqrt(stiff) * 0.86;
  const n = Math.max(1, Math.ceil(dt / 0.009));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    t.v.x += ((to.x - t.at.x) * stiff - t.v.x * damp) * h;
    t.v.y += ((to.y - t.at.y) * stiff - t.v.y * damp) * h;
    t.at.x += t.v.x * h;
    t.at.y += t.v.y * h;
  }
  t.tight += (tight - t.tight) * (1 - Math.exp(-dt / 0.24));
  const still = Math.hypot(to.x - t.at.x, to.y - t.at.y) < 0.3 && Math.hypot(t.v.x, t.v.y) < 2 && Math.abs(tight - t.tight) < 0.01;
  if (still) {
    t.at = { ...to };
    t.v = { x: 0, y: 0 };
    t.tight = tight;
  }
  return !still;
}

export interface Beam {
  from: [number, number, number];
  aim: [number, number, number];
  width: number;
}

/** The beam for where the torch points. `dt` 0 = at once. */
export function beamOf(t: Torch, s: Scene, dt: number): Beam {
  const ray = rayAt(s.room, t.at.x, t.at.y);
  const wall = clamp(hallDepth(ray), 0.5, 4.4);
  t.depth = dt > 0 ? t.depth + (wall - t.depth) * (1 - Math.exp(-dt / 0.09)) : wall;
  const to: Vec = { x: ray.x * t.depth, y: ray.y * t.depth, z: t.depth };
  const from = torchFrom(to, s.room, s.hero);
  const [x, y, z] = [to.x - from.x, to.y - from.y, to.z - from.z];
  const l = Math.hypot(x, y, z) || 1;
  return { from: [from.x, from.y, from.z], aim: [x / l, y / l, z / l], width: beamWidth(from, to, s.room.f, s.spot * (1 - 0.34 * t.tight)) };
}

/** The first look round: the light comes on over the pipes under the title, goes along them and stays beside the title. */
export const OPENING_S = 4.6;
export function opening(t: number, s: Scene): { at: Point; power: number } {
  const { width, height, phone } = s.hero;
  const a = phone ? { x: width * 0.94, y: s.photo.height * 0.4 } : { x: width * 0.12, y: height * 0.16 };
  const b = phone ? { x: width * 0.2, y: s.photo.height * 0.9 } : { x: s.photo.left + s.photo.width * 0.3, y: height * 0.74 };
  const [k, m] = [smoothstep(0.5, 2.7, t), smoothstep(2.6, OPENING_S, t)];
  const arc = Math.sin(Math.PI * k) * (phone ? -14 : 46);
  const x = a.x + (b.x - a.x) * k;
  const y = a.y + (b.y - a.y) * k + arc;
  return { at: { x: x + (s.rest.x - x) * m, y: y + (s.rest.y - y) * m }, power: smoothstep(0.15, 1.15, t) };
}
