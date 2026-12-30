/** Where the notebook lies (pure): a plane that goes away to the upper left, the book on it, the title on its cover. */
import type { SurfaceScene } from "../kit/surface/measure";
import { add, dot, type Vec3 } from "../kit/mesh/mesh";

/** The mesh stage's eye is this far from the wall. */
const FAR = 1500;
/** Towards the light: the bright wall of the still, right of the book and above it. It rakes over the cover. */
export const SUN: Vec3 = [0.7, -0.43, 0.57];

export interface Seat {
  /** Size against the drawing, which is made for a 1440 px page. */
  k: number;
  /** The corner at the head of the spine, on the table. */
  o: Vec3;
  /** Along the head, along the spine, up from the table. */
  x: Vec3;
  y: Vec3;
  n: Vec3;
  wide: number;
  long: number;
  /** To the uppermost page. */
  thick: number;
  /** The title on the cover: left, top, width, height, from `o`. */
  title: readonly [number, number, number, number];
  eye: readonly [number, number];
}

/** Drawn sizes. */
export const WIDE = 652;
export const LONG = 905;
export const THICK = 62;
export const BOARD = 5;

export const eyeOf = (s: Pick<SurfaceScene, "width" | "height">): readonly [number, number] => [s.width * 0.42, s.height * 0.42];

/** Turned (its right side to us), pitched (its head away) and rolled. */
export function frame(turn: number, pitch: number, roll: number): Pick<Seat, "x" | "y" | "n"> {
  const [ct, st, cp, sp, cr, sr] = [Math.cos(turn), Math.sin(turn), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const go = ([x, y, z]: Vec3): Vec3 => {
    const [a, b, c] = [x * ct - z * st, y, x * st + z * ct];
    return [a * cr - b * sr, a * sr + b * cr, c];
  };
  return { x: go([1, 0, 0]), y: go([0, cp, sp]), n: go([0, -sp, cp]) };
}

export const world = (s: Pick<Seat, "o" | "x" | "y" | "n">, a: number, b: number, h: number): Vec3 => add(add(add(s.o, s.x, a), s.y, b), s.n, h);

/** On the page, css px. */
export function seen(eye: readonly [number, number], p: Vec3): readonly [number, number] {
  const k = FAR / (FAR - p[2]);
  return [eye[0] + (p[0] - eye[0]) * k, eye[1] + (p[1] - eye[1]) * k];
}

/** What of the plane `h` above the table is seen at (x, y): along the head, along the spine. */
export function under(s: Seat, x: number, y: number, h: number): readonly [number, number] {
  const eye: Vec3 = [s.eye[0], s.eye[1], FAR];
  const ray: Vec3 = [x - eye[0], y - eye[1], -FAR];
  const from = add(add(s.o, s.n, h), eye, -1);
  const w = add(add(eye, ray, dot(from, s.n) / dot(ray, s.n)), s.o, -1);
  return [dot(w, s.x), dot(w, s.y)];
}

/** Its size is found so that the title on it is as wide as the page's, and stands where that stands. */
export function seatOf(s: Pick<SurfaceScene, "width" | "height" | "phone" | "ink">): Seat {
  const { ink, phone } = s;
  const axes = frame(phone ? 0.3 : 0.36, phone ? 0.36 : 0.4, phone ? -0.06 : -0.075);
  const eye = eyeOf(s);
  // The title on the drawn cover: its left end, its middle from the head, its width.
  const [left, middle, broad] = phone ? [42, 140, 520] : [64, 130, 500];
  const goal: readonly [number, number] = [ink.left, ink.top + ink.height * 0.5];
  // On a phone the title would fill the page to both sides; a little smaller, and the side of the book is seen.
  const width = ink.width * (phone ? 0.87 : 1);
  let k = width / broad;
  let o: Vec3 = [0, 0, 0];
  const ends = (): readonly [number, number] => {
    const h = (THICK + BOARD) * k;
    // Its head's left corner touches the wall; so the title's depth is known, and with it where the corner is.
    const own = world({ o: [0, 0, 6], ...axes }, left * k, middle * k, h);
    const near = (FAR - own[2]) / FAR;
    o = [eye[0] + (goal[0] - eye[0]) * near - own[0], eye[1] + (goal[1] - eye[1]) * near - own[1], 6];
    const at = { o, ...axes };
    return [seen(eye, world(at, left * k, middle * k, h))[0], seen(eye, world(at, (left + broad) * k, middle * k, h))[0]];
  };
  for (let i = 0; i < 12; i++) {
    const [a, b] = ends();
    k *= width / (b - a);
  }
  ends();
  const high = (broad * ink.height) / ink.width * 1.08;
  return { k, o, ...axes, wide: WIDE * k, long: LONG * k, thick: THICK * k, title: [left * k, (middle - high / 2) * k, broad * k, high * k], eye };
}

/** What the shadow map has to hold: the part of the book and the table that the page shows. */
export function shadeOf(s: Seat, high: number): { left: number; top: number; width: number; height: number } {
  const last = Math.min(s.long, under(s, s.eye[0], high, 0)[1]) + 20 * s.k;
  const box = [1e9, 1e9, -1e9, -1e9];
  for (const a of [-30 * s.k, s.wide + 190 * s.k]) for (const b of [-90 * s.k, last]) for (const h of [0, 200 * s.k]) {
    const p = world(s, a, b, h);
    const at = [p[0] - (SUN[0] / SUN[2]) * p[2], p[1] - (SUN[1] / SUN[2]) * p[2]];
    for (const i of [0, 1]) {
      box[i] = Math.min(box[i], at[i]);
      box[i + 2] = Math.max(box[i + 2], at[i]);
    }
  }
  return { left: box[0], top: box[1], width: box[2] - box[0], height: box[3] - box[1] };
}

/** He begins here in the still, a share of its width; left of him there is only wall. */
export const HE = 0.25;

/** Puts the still where he stands beside the book and not under the title. */
export function besideTheBook({ width, height }: { width: number; height: number }, at: { left: number; top: number; width: number; height: number }, titleRight: number): { left: number; top: number; scale: number } {
  const scale = Math.max(1, (height * 1.02) / at.height, width > 1500 ? 1.12 : 1);
  const wide = at.width * scale;
  // The book ends about 150 px right of the title, the apple with it.
  const left = Math.max(at.left, titleRight + Math.min(225, width * 0.145) - HE * wide);
  return { left: width < 1100 ? Math.max(left, titleRight + 40 - HE * wide) : left, top: 0, scale };
}
