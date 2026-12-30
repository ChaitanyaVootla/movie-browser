/**
 * Where the walls stand, pure. The world has its origin at the vanishing point: x to the right, y down, z towards us, in
 * css px as they look at the still's own depth (z = 0); a point is drawn at `cam + (x, y) / (1 - z / DEEP)`.
 */
import { clamp, type Rect } from "../kit";

export const PICTURE_NAME = "mbokHoNDUln1gpIzzz6w0zGJbe0";
export const PICTURE = { width: 3840, height: 2160 } as const;
/** The gap he stands in, in shares of the still: its edges at the top and at the foot (they lean a little). */
export const GAP = { left: [0.4128, 0.4192], right: [0.5488, 0.5535] } as const;
/** The horizon in the still: the height of the lens. */
const HORIZON = 0.31;
/** Distance of the eye from the still's depth, in units of a still 540 px high. */
const DEEP = 1200;
/** How much larger the front of the near walls is drawn than the far one, and their back edge. */
export const NEAR = 1.7;
export const BACK = 1.07;

/** How far the ivy may stand out over the edge of a near wall, with a shake of the wall. */
export const OVERHANG = 41;

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  /** The still as the page has it. */
  photo: Rect;
  /** The box of the logo's picture. */
  logo: Rect;
  /** Lines of text and the rows of buttons under it. */
  rows: readonly Rect[];
}

export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  /** 1 for a still 540 px high: the scale of leaves, pores and blocks. */
  s: number;
  /** What the still is moved and scaled by. */
  shift: number;
  scale: number;
  photo: Rect;
  cam: { x: number; y: number; deep: number };
  /** z of the near walls' front and back edge. */
  front: number;
  back: number;
  /** The gap in world x at the top and at the foot of the still, and what its lean is per px. */
  gap: { left: number; right: number; leanL: number; leanR: number };
  /** World x of the near blocks' edges at rest: the wall with the title ends at `joint`, the door runs from there to `door`, the other side begins at `other`. Without a door `joint` = `door`. */
  joint: number;
  door: number;
  other: number;
  hasDoor: boolean;
  /** World y at the hero's top and bottom on the near front. */
  top: number;
  bottom: number;
  logo: Rect;
  rows: readonly Rect[];
  /** Everything written under the title in one box. */
  text: Rect;
}

export const scaleAt = (l: Pick<Scene, "cam">, z: number) => 1 / (1 - z / l.cam.deep);
export function toScreen(l: Pick<Scene, "cam">, x: number, y: number, z: number): { x: number; y: number } {
  const k = scaleAt(l, z);
  return { x: l.cam.x + x * k, y: l.cam.y + y * k };
}

/** Where the still goes, so that he stands clear of the text: only the gap of it is seen, the rest is our walls. */
export function asideOf(m: Pick<Measured, "width" | "height" | "phone" | "photo" | "logo" | "rows">): { shift: number; scale: number } {
  if (m.phone) return { shift: 0, scale: 1 };
  const { width: W, photo } = m;
  const words = Math.max(m.logo.left + m.logo.width, ...m.rows.map((r) => r.left + r.width));
  const share = GAP.right[0] - GAP.left[1];
  // On an upright screen the gap may take no more than this of what is left beside the text.
  const scale = clamp((0.72 * (W - words)) / (share * photo.width), 0.72, 1);
  const wide = share * photo.width * scale;
  const middle = clamp(0.725 * W, words + 14 + wide / 2, W - wide / 2 - 0.028 * W);
  return { shift: Math.round(middle - (photo.left + ((GAP.left[1] + GAP.right[0]) / 2) * photo.width * scale)), scale };
}

export function sceneOf(m: Measured): Scene | null {
  const { width, height, phone, logo, rows } = m;
  if (logo.width < 80 || m.photo.width < 120) return null;
  const { shift, scale } = asideOf(m);
  const photo = { left: m.photo.left + shift, top: m.photo.top, width: m.photo.width * scale, height: m.photo.height * scale };
  const s = photo.height / 540;
  const at = (share: number) => photo.left + share * photo.width;
  const x = at((GAP.left[0] + GAP.right[1]) / 2);
  const y = photo.top + HORIZON * photo.height;
  const deep = DEEP * s;
  const wide = at(GAP.right[0]) - at(GAP.left[0]);
  const edge = -(wide / 2 + (phone ? 0.52 : 0.56) * wide);
  const other = wide / 2 + (phone ? 0.5 : 0.42) * wide;
  const written = Math.max(logo.left + logo.width, 0);
  // The door: what is left of the near wall between the title and the passage.
  const room = x + edge * NEAR - written;
  const hasDoor = !phone && room > 130 * s;
  const joint = hasDoor ? (written + Math.max(26 * s, 0.17 * room) - x) / NEAR : edge;
  const left = Math.min(...rows.map((r) => r.left), logo.left);
  const text = rows.length
    ? { left, top: Math.min(...rows.map((r) => r.top)), width: Math.max(...rows.map((r) => r.left + r.width)) - left, height: Math.max(...rows.map((r) => r.top + r.height)) - Math.min(...rows.map((r) => r.top)) }
    : { left, top: logo.top + logo.height, width: logo.width, height: 1 };
  return {
    width, height, phone, s, shift, scale, photo,
    cam: { x, y, deep },
    front: deep * (1 - 1 / NEAR),
    back: deep * (1 - 1 / BACK),
    gap: {
      left: at(GAP.left[0]) - x, right: at(GAP.right[0]) - x,
      leanL: ((GAP.left[1] - GAP.left[0]) * photo.width) / photo.height, leanR: ((GAP.right[1] - GAP.right[0]) * photo.width) / photo.height,
    },
    joint, door: edge, other, hasDoor,
    top: -y / NEAR, bottom: (height - y) / NEAR,
    logo, rows, text,
  };
}

/** How far the blocks may go, in world px: never over the man in the gap, never out of the picture. */
export function limitsOf(l: Scene): { wall: [number, number]; door: [number, number]; other: [number, number] } {
  // The near edge may come as far as the gap's own edge as drawn on the screen, less what the ivy hangs over it.
  const shut = l.gap.left / NEAR - l.door - OVERHANG * l.s;
  const shutR = l.gap.right / NEAR - l.other + OVERHANG * l.s;
  const push = 30 * l.s;
  return l.hasDoor ? { wall: [-push, push], door: [-push * 1.6, shut], other: [shutR, 60 * l.s] } : { wall: [-push * 1.4, Math.min(shut, push * 1.6)], door: [0, 0], other: [shutR, 60 * l.s] };
}
