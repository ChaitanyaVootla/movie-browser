/**
 * Where the rose grows, in the layer's css pixels. Pure. Shares of the still were measured on it: a new image needs new
 * ones. The plan of the plant is drawn once for a wide title and once for the phone, from the title's own box.
 */
import { clamp, type Rect } from "../kit";
import type { Vec3 } from "./turn";

/** The still these numbers belong to. */
export const PICTURE_NAME = "qM5BnuNyyR7PqE5DKoGLD7zUmTW";
/** In shares of the still: his back, the end of her dress, where their feet are, the two faces. */
const PAIR = { left: 0.385, right: 0.675, feet: 0.745 };
export const FACES = [
  { x: 0.497, y: 0.225, rx: 0.045, ry: 0.09 },
  { x: 0.547, y: 0.29, rx: 0.032, ry: 0.06 },
] as const;

export interface Hero {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** The lines of text and the buttons under the title. */
  rows: readonly Rect[];
  /** The still's box before it is moved. */
  photo: Rect;
}

export type Turnout = "bloom" | "half" | "bud";
/** A side shoot: where it leaves the stem (by the stem's points: 3.4 is beyond the fourth), the way it takes (from there, in plan units), what it carries. */
export interface ShootPlan {
  at: number;
  way: readonly Vec3[];
  flower: Turnout;
  /** Radius of the flower in plan units. */
  size: number;
  /** Where the flower looks. */
  look: Vec3;
}
export interface SprayPlan {
  /** -1: on the main stem, else the number of the shoot. */
  on: number;
  at: number;
  /** The way its stalk goes, and how big its leaves are. */
  way: Vec3;
  size: number;
  leaves: 3 | 5 | 7;
}
export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  rows: readonly Rect[];
  /** Css px per plan unit. */
  k: number;
  /** The main stem: points and thickness, root first. */
  stem: readonly (readonly [number, number, number, number])[];
  shoots: readonly ShootPlan[];
  sprays: readonly SprayPlan[];
  /** The light fades between these two, right to left, and sinks between these two heights (css px). */
  fall: { from: number; to: number };
  sink: { from: number; to: number };
  /** The still is moved and scaled by this. */
  shift: number;
  scale: number;
  faces: readonly { x: number; y: number; rx: number; ry: number }[];
  /** His back, where the two of them stand beside the title; null where they stand above it. */
  back: number | null;
  /** Where lost petals come to lie beside the text. */
  floor: number;
}

/** Above 768 px the still hangs on the right edge whatever its focal point: it moves to the right, off the title, and shrinks where the hero is tall. */
export function asideOf(h: Pick<Hero, "width" | "height" | "phone" | "ink" | "photo">): { shift: number; scale: number } {
  if (h.phone) return { shift: 0, scale: 1 };
  const { photo, ink } = h;
  const end = ink.left + ink.width;
  // Room for the big rose between the title and his back.
  const want = end + 245 - (photo.left + PAIR.left * photo.width);
  const most = h.width - (photo.left + PAIR.right * photo.width) - 12;
  if (want <= most) return { shift: Math.round(clamp(Math.max(want, 0.03 * h.width), 0, Math.max(0, most))), scale: 1 };
  if (ink.top < 0.42 * h.height) return { shift: Math.round(Math.max(0, most)), scale: 1 };
  // A tall hero: the two of them dance above the title.
  const scale = clamp((ink.top - 8 - photo.top) / (PAIR.feet * photo.height), 0.6, 1);
  const centre = photo.left + 0.54 * photo.width * scale;
  return { shift: Math.round(0.56 * h.width - centre), scale };
}

type Point4 = [number, number, number, number];

/** The wide plan, from the title's left top corner; the title is 500 units wide and 128 high. `up` squeezes what stands above it. */
function widePlan(up: number, foot: number, big: number): Pick<Scene, "stem" | "shoots" | "sprays"> {
  const stem: Point4[] = [
    [676, foot + 60, -46, 12.5],
    [652, foot - 60, -40, 11.6],
    [612, 196, -26, 10.4],
    [598, 116, 2, 9.4],
    [570, 60, 16, 8.6],
    [520, 34, -10, 7.9],
    [452, 32, -20, 7.2],
    [392, 0, -12, 6.6],
    [330, -20 * up, 14, 6],
    [262, -14 * up, 18, 5.5],
    [196, 4, -10, 5],
    [126, 6, -18, 4.4],
    [62, -20 * up, -8, 3.7],
    [14, -44 * up, 10, 2.9],
    [-14, -84 * up, 18, 2],
  ];
  const shoots: ShootPlan[] = [
    { at: 3.4, way: [[26 * big, -14, 14], [48 * big * big, -42, 30]], flower: "bloom", size: 96 * big, look: [-0.3, 0.5, 0.82] },
    { at: 7.57, way: [[-2, -24 * up, 6], [14, -46 * up, 16]], flower: "bloom", size: 72 * (0.6 + 0.4 * up), look: [0.12, 0.62, 0.78] },
    { at: 10.56, way: [[-8, -24 * up, 4], [-6, -46 * up, 12]], flower: "bloom", size: 56 * (0.62 + 0.38 * up), look: [0.34, 0.6, 0.72] },
    { at: 5.58, way: [[10, -36 * up, 4], [8, -78 * up, 8], [24, -112 * up, 12]], flower: "half", size: 42 * (0.7 + 0.3 * up), look: [0.3, 0.86, 0.4] },
    { at: 9.1, way: [[-14, -34 * up, 0], [-16, -74 * up, 6]], flower: "bud", size: 28, look: [-0.2, 0.95, 0.25] },
    { at: 2.1, way: [[34, -4, 10], [78, -30, 18], [104, -72, 20]], flower: "bud", size: 30, look: [0.42, 0.86, 0.3] },
    { at: 14, way: [[-3, -10 * up, 2], [-2, -22 * up, 5]], flower: "bud", size: 22, look: [0.12, 0.98, 0.2] },
    // A thin one goes back under the title, half behind the feet of the letters.
    { at: 2.62, way: [[-34, -8, 8], [-88, -34, 5], [-150, -22, -7], [-216, -17, -14], [-284, -36, 6], [-340, -28, 12], [-372, -42, 14]], flower: "bud", size: 21, look: [-0.55, 0.78, 0.3] },
    { at: 6.8, way: [[-20, -30 * up, -6], [-52, -58 * up, -8], [-66, -104 * up, 0]], flower: "bud", size: 25, look: [-0.1, 0.97, 0.2] },
  ];
  const sprays: SprayPlan[] = [
    { on: -1, at: 0.64, way: [0.62, 0.72, 0.25], size: 46, leaves: 7 },
    { on: -1, at: 1.02, way: [-0.62, 0.62, 0.4], size: 42, leaves: 5 },
    { on: -1, at: 1.55, way: [0.8, 0.5, 0.35], size: 43, leaves: 7 },
    { on: -1, at: 2.57, way: [-0.5, -0.8, 0.4], size: 36, leaves: 5 },
    { on: 0, at: 0.42, way: [0.8, -0.55, 0.3], size: 54, leaves: 5 },
    { on: 0, at: 0.55, way: [0.55, 0.78, -0.5], size: 58, leaves: 5 },
    { on: 0, at: 0.5, way: [-0.55, 0.8, -0.5], size: 48, leaves: 5 },
    { on: -1, at: 5, way: [-0.3, -0.72, 0.62], size: 30, leaves: 3 },
    { on: -1, at: 4.5, way: [0.1, 0.9, -0.4], size: 40, leaves: 5 },
    { on: 3, at: 0.36, way: [0.85, 0.45, 0.15], size: 38, leaves: 5 },
    { on: 3, at: 0.66, way: [-0.8, 0.4, 0.2], size: 31, leaves: 5 },
    { on: 1, at: 0.5, way: [0.9, 0.12, 0.3], size: 44, leaves: 5 },
    { on: 1, at: 0.4, way: [-0.88, 0.3, -0.2], size: 46, leaves: 5 },
    { on: 1, at: 0.6, way: [-0.35, 0.9, -0.6], size: 44, leaves: 3 },
    { on: 4, at: 0.45, way: [0.7, 0.5, 0.3], size: 28, leaves: 3 },
    { on: 2, at: 0.35, way: [0.85, 0.2, 0.3], size: 38, leaves: 5 },
    { on: 2, at: 0.5, way: [-0.85, 0.3, 0.1], size: 40, leaves: 5 },
    { on: 2, at: 0.6, way: [0.3, 0.9, -0.6], size: 38, leaves: 3 },
    { on: -1, at: 11.6, way: [-0.55, 0.65, 0.4], size: 30, leaves: 5 },
    { on: -1, at: 12.8, way: [0.75, 0.5, 0.2], size: 27, leaves: 5 },
    { on: -1, at: 13.3, way: [-0.8, 0.3, 0.3], size: 21, leaves: 3 },
    { on: 5, at: 0.5, way: [0.8, -0.3, 0.35], size: 37, leaves: 5 },
    { on: 5, at: 0.72, way: [-0.5, 0.75, 0.1], size: 28, leaves: 3 },
    { on: 7, at: 0.1, way: [-0.75, 0.6, -0.5], size: 27, leaves: 3 },
    { on: 7, at: 0.36, way: [-0.8, 0.3, -0.4], size: 30, leaves: 5 },
    { on: 7, at: 0.6, way: [-0.75, -0.1, 0.5], size: 24, leaves: 3 },
    { on: 7, at: 0.92, way: [-0.85, -0.25, 0.4], size: 20, leaves: 3 },
    { on: 8, at: 0.5, way: [-0.8, 0.35, 0.3], size: 29, leaves: 5 },
    { on: 8, at: 0.72, way: [0.8, 0.45, -0.1], size: 26, leaves: 3 },
  ];
  return { stem, shoots, sprays };
}

/** The phone: it comes in from the right edge and lies along the top of the title. */
function smallPlan(): Pick<Scene, "stem" | "shoots" | "sprays"> {
  const stem: Point4[] = [
    [690, 140, -30, 9],
    [612, 104, -10, 8.4],
    [560, 56, 12, 7.8],
    [500, 26, -12, 7],
    [420, 8, -18, 6.4],
    [340, -20, 12, 5.8],
    [250, -14, 16, 5.2],
    [170, 2, -12, 4.6],
    [84, -10, -10, 4],
    [10, -26, 10, 3.2],
    [-50, -60, 14, 2.3],
  ];
  const shoots: ShootPlan[] = [
    { at: 2.56, way: [[16, -30, 10], [44, -72, 22]], flower: "bloom", size: 80, look: [-0.36, 0.55, 0.78] },
    { at: 7.8, way: [[-10, -24, 6], [-14, -48, 14]], flower: "bloom", size: 66, look: [0.34, 0.58, 0.76] },
    { at: 5.2, way: [[-3, -10, 5], [3, -20, 10]], flower: "bud", size: 22, look: [0.1, 0.96, 0.24] },
    { at: 9.8, way: [[-6, -30, 4], [2, -64, 8]], flower: "bud", size: 26, look: [0.1, 0.95, 0.2] },
  ];
  const sprays: SprayPlan[] = [
    { on: 0, at: 0.4, way: [0.8, 0.5, -0.1], size: 46, leaves: 5 },
    { on: 0, at: 0.35, way: [-0.85, 0.2, 0.2], size: 40, leaves: 5 },
    { on: 1, at: 0.4, way: [0.85, 0.2, 0.2], size: 38, leaves: 5 },
    { on: 1, at: 0.5, way: [-0.8, 0.4, 0.1], size: 38, leaves: 5 },
    { on: -1, at: 4.5, way: [-0.3, 0.8, 0.4], size: 30, leaves: 3 },
    { on: 2, at: 0.45, way: [0.8, 0.45, 0.2], size: 27, leaves: 3 },
    { on: -1, at: 9.4, way: [-0.8, 0.1, 0.4], size: 28, leaves: 5 },
  ];
  return { stem, shoots, sprays };
}

export function sceneOf(h: Hero): Scene | null {
  const { width, height, phone, ink, rows } = h;
  if (ink.width < 80 || h.photo.width < 100) return null;
  const k = ink.width / 500;
  const { shift, scale } = asideOf(h);
  const photo = { left: h.photo.left + shift, top: h.photo.top, width: h.photo.width * scale, height: h.photo.height * scale };
  // A tall hero has the two of them above the title: the roses keep low.
  const up = scale < 1 ? 0.72 : clamp((ink.top - 6) / 165, 0.5, 1.12);
  const plan = phone ? smallPlan() : widePlan(up, (height - ink.top) / k, scale < 1 ? 1 : clamp((photo.left + PAIR.left * photo.width - ink.left - ink.width) / 245, 0.74, 1));
  const right = ink.left + ink.width;
  return {
    width, height, phone, ink, rows, k,
    ...plan,
    fall: { from: ink.left - 40, to: right + 60 * k },
    sink: phone ? { from: height, to: height - 1 } : { from: height - 6, to: height - 150 },
    shift, scale,
    faces: FACES.map((f) => ({ x: photo.left + f.x * photo.width, y: photo.top + f.y * photo.height, rx: f.rx * photo.width, ry: f.ry * photo.height })),
    back: phone || scale < 1 ? null : photo.left + PAIR.left * photo.width,
    floor: height - 26,
  };
}
