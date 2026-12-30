/** Where everything is: a camera over the hero, the bat across the title and what it must keep off. Pure. */
import { clamp, type Circle, type Rect } from "../kit";
import { batRadius } from "./bat-mesh";

/** World: layer px on the plane of the title (z = 0), y down, z towards us. */
export type V3 = readonly [number, number, number];
export interface Camera {
  x: number;
  y: number;
  /** Its distance to the title. */
  f: number;
}
export const project = (c: Camera, [x, y, z]: V3): V3 => {
  const s = c.f / Math.max(1, c.f - z);
  return [c.x + (x - c.x) * s, c.y + (y - c.y) * s, s];
};
/** The world point that is seen at (sx, sy) when things there are `s` times their size. */
export const behind = (c: Camera, sx: number, sy: number, s: number): V3 => [c.x + (sx - c.x) / s, c.y + (sy - c.y) / s, c.f - c.f / s];

/** Hands at the knob, `yaw` = how far it points at us (0 = along the title), `pitch` = up. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}
export const along = (yaw: number, pitch: number): V3 => [Math.cos(pitch) * Math.cos(yaw), -Math.sin(pitch), Math.cos(pitch) * Math.sin(yaw)];
/** A point of the bat's axis, `t` of the way to the end. */
export const onBat = (p: Pose, length: number, t: number): V3 => {
  const d = along(p.yaw, p.pitch);
  return [p.x + d[0] * length * t, p.y + d[1] * length * t, p.z + d[2] * length * t];
};

export interface Bat {
  length: number;
  rest: Pose;
  /** Its body on screen at rest. */
  box: Rect;
  /** Where its barrel knocks (on the plane of the title). */
  knock: { x: number; y: number };
}

export interface HeroNow {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** The y of the letter tops under x0..x1. */
  top: (x0: number, x1: number) => number;
  /** Faces of the still. */
  faces: readonly Circle[];
  /** Nothing goes above this. */
  ceiling: number;
}

export const YAW = 0.74;
const SPOTS = Array.from({ length: 41 }, (_, i) => i / 40);
/** Enough to tell whether it is near something. */
export const FEW_SPOTS = SPOTS.filter((_, i) => i % 3 === 1);

/** The bat's outline on screen: per spot its middle and half its thickness. */
export function outline(c: Camera, p: Pose, length: number, spots: readonly number[] = SPOTS): { x: number; y: number; r: number }[] {
  return spots.map((t) => {
    const [x, y, s] = project(c, onBat(p, length, t));
    return { x, y, r: batRadius(clamp(t, 0.004, 0.985)) * length * s };
  });
}
export function boxOf(c: Camera, p: Pose, length: number): Rect {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const o of outline(c, p, length)) {
    l = Math.min(l, o.x - o.r * 0.6);
    r = Math.max(r, o.x + o.r * 0.6);
    t = Math.min(t, o.y - o.r);
    b = Math.max(b, o.y + o.r);
  }
  return { left: l, top: t, width: r - l, height: b - t };
}

export const cameraFor = (h: HeroNow, length: number): Camera => ({ x: h.ink.left + h.ink.width * 0.52, y: h.ink.top + h.ink.height * 0.4, f: length * 1.5 });

/** Lies it on the letters: the knob on the first ones, the barrel over the last ones and out towards us. */
export function lay(h: HeroNow, c: Camera, length: number, yaw = YAW): Bat {
  const { ink } = h;
  const left = ink.left - length * 0.012;
  const grip = h.top(left, left + ink.width * 0.12);
  const base: Pose = { x: left, y: grip - batRadius(0.014) * length * 1.02, z: length * 0.02, yaw, pitch: 0 };
  // Lowered until the thick part touches a letter. Deeper than a hair is inside it.
  let [lo, hi] = [-0.35, 0.6];
  const gap = (pitch: number): number => {
    let least = Infinity;
    for (const o of outline(c, { ...base, pitch }, length)) {
      if (o.x < ink.left + ink.width * 0.45 || o.x > ink.left + ink.width) continue;
      least = Math.min(least, h.top(o.x - 6, o.x + 6) - (o.y + o.r));
    }
    return least;
  };
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (gap(mid) > -1.5) hi = mid;
    else lo = mid;
  }
  const rest = { ...base, pitch: hi };
  let knock = { x: ink.left + ink.width * 0.9, y: h.top(ink.left + ink.width * 0.85, ink.left + ink.width * 0.95) };
  let least = Infinity;
  for (const o of outline(c, rest, length)) {
    if (o.x < ink.left + ink.width * 0.45 || o.x > ink.left + ink.width) continue;
    const g = h.top(o.x - 6, o.x + 6) - (o.y + o.r);
    if (g < least + 0.4) [least, knock] = [Math.min(g, least), { x: o.x, y: o.y + o.r }];
  }
  return { length, rest, box: boxOf(c, rest, length), knock };
}

/** As big as the title and the hero allow, clear of faces and edges. */
export function placeBat(h: HeroNow, size: number): { camera: Camera; bat: Bat } {
  const wish = Math.max(h.ink.width * 1.3, h.phone ? 0 : Math.min(h.height * 1.25, h.ink.width * 1.62)) * size;
  let out: { camera: Camera; bat: Bat } | null = null;
  for (let k = 1; k > 0.42; k -= 0.03) {
    const camera = cameraFor(h, wish * k);
    const bat = lay(h, camera, wish * k);
    out = { camera, bat };
    const b = bat.box;
    const right = h.width - (h.phone ? 6 : 16);
    const clear = outline(camera, bat.rest, bat.length).every((o) => h.faces.every((f) => Math.hypot(f.x - o.x, f.y - o.y) > f.r + o.r));
    if (b.left + b.width <= right && b.top >= h.ceiling && clear) return out;
  }
  return out ?? { camera: cameraFor(h, wish), bat: lay(h, cameraFor(h, wish), wish) };
}
