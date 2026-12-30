/**
 * Where the snow bank, the hollow with the fire and the pile of sticks lie on this page. Two arrangements: the fire
 * beside the title (its light falls on the letters from the side), and above its first word where the title would
 * reach his face (phones, tablets). Pure; css px of the layer, y down.
 */
import { clamp, type Rect } from "../kit";

/** The still, and where his face begins in it (shares of the picture). */
export const PICTURE_NAME = "7LAHNbTToy7KDsAa2Z1IOG6wLGC";
export const PICTURE = { width: 3840, height: 2160 };
const FACE_LEFT = 0.625;

/** Half the bed of coals, and half the hollow it lies in, at scale 1. */
export const BED = { rx: 62, ry: 15 };
export const HOLLOW = { rx: 88, ry: 26 };
export const CREST_POINTS = 8;

export interface EmberScene {
  width: number;
  height: number;
  phone: boolean;
  /** The fire is right of the title; otherwise above its first word. */
  beside: boolean;
  /** Scale of the fire. */
  s: number;
  fire: { x: number; y: number };
  /** The middle of the pile of sticks. */
  pile: { x: number; y: number };
  /** The bank's upper edge, left to right. */
  crest: readonly (readonly [number, number])[];
  /** The bank ends here and fades over so many px before. */
  foot: number;
  soft: number;
  /** Between these its edge loosens into the still. */
  thin: readonly [number, number];
  ink: Rect | null;
  /** Rows of text under the title: the snow is dark behind them. */
  rows: readonly Rect[];
  photo: Rect;
  /** Left edge of his face. */
  face: number;
}

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect | null;
  rows: readonly Rect[];
  photo: Rect;
}

const right = (r: Rect) => r.left + r.width;
const bottom = (r: Rect) => r.top + r.height;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function sceneOf(m: Measured, size: number): EmberScene | null {
  const { width, height, phone, photo } = m;
  if (width < 280 || height < 200) return null;
  const ink = m.ink ?? { left: phone ? width * 0.17 : 48, top: height * 0.46, width: phone ? width * 0.66 : 500, height: phone ? 28 : 53 };
  const face = photo.left + photo.width * FACE_LEFT;
  const wanted = clamp(height / 482, 0.84, 1.24) * size;
  const beside = !phone && right(ink) + (HOLLOW.rx * 2 + 4) * 0.84 * size < face + 30;
  const under = m.rows.length ? Math.min(...m.rows.map((r) => r.top)) : height;
  if (beside) {
    const s = Math.min(wanted, (face + 30 - right(ink)) / (HOLLOW.rx * 2 + 4));
    const fire = { x: right(ink) + HOLLOW.rx * s + 4, y: bottom(ink) + 5 * s };
    const back = fire.y - 33 * s;
    const feet = bottom(ink);
    // Down to the foot before it reaches his mouth.
    const [brow, end] = [fire.x + 58 * s, Math.min(fire.x + 400 * s, face + 74)];
    return {
      width, height, phone, beside, s, fire, face, photo, rows: m.rows, ink: m.ink,
      pile: { x: Math.min(fire.x + 112 * s, Math.max(face - 40 * s, fire.x + 40 * s)), y: fire.y + 45 * s },
      crest: [
        [-40, feet - 21], [ink.left + ink.width * 0.24, feet - 13], [ink.left + ink.width * 0.66, feet - 19],
        [fire.x - 66 * s, back + 3 * s], [brow, back - 3 * s], [mix(brow, end, 0.27), fire.y + 2 * s],
        [mix(brow, end, 0.6), fire.y + 78 * s], [end, height + 40],
      ],
      foot: height, soft: height * 0.3, thin: [mix(brow, end, 0.21), mix(brow, end, 0.8)],
    };
  }
  const s = phone ? 0.64 * size : Math.min(wanted, 0.94 * size);
  const fire = { x: phone ? Math.max(62, ink.left + 16) : ink.left + 98 * s, y: ink.top - (phone ? 15 : 22) * s - 2 };
  const back = fire.y - 31 * s;
  return {
    width, height, phone, beside, s, fire, face, photo, rows: m.rows, ink: m.ink,
    pile: { x: fire.x + 124 * s, y: fire.y + (phone ? 4 : 8) * s },
    crest: [
      [-40, back + 2], [fire.x - 70 * s, back + 1], [fire.x + 46 * s, back - 2 * s], [fire.x + 118 * s, fire.y - 13 * s],
      [fire.x + 200 * s, fire.y + 3 * s], [phone ? ink.left + ink.width * 0.86 : right(ink) - 100, ink.top + ink.height * 0.62],
      [phone ? width * 0.98 : right(ink) - 6, bottom(ink) + 8], [phone ? width * 1.2 : right(ink) + 130, phone ? bottom(ink) + 20 : height + 40],
    ],
    foot: phone ? Math.min(under - 1, bottom(ink) + 14) : height,
    soft: phone ? 24 : height * 0.26,
    thin: phone ? [ink.left + ink.width * 0.6, width] : [ink.left + ink.width * 0.76, right(ink) + 50],
  };
}

/** The bank's upper edge at x (the shader has the same curve). */
export function crestAt(crest: EmberScene["crest"], x: number): number {
  if (x <= crest[0][0]) return crest[0][1];
  for (let i = 1; i < crest.length; i++) {
    const [x1, y1] = crest[i];
    if (x > x1) continue;
    const [x0, y0] = crest[i - 1];
    const t = (x - x0) / Math.max(1, x1 - x0);
    return y0 + (y1 - y0) * t * t * (3 - 2 * t);
  }
  return crest[crest.length - 1][1];
}

/** The part of the page the bank is drawn on. */
export function bankRect(l: EmberScene): Rect {
  const top = Math.floor(Math.min(...l.crest.map(([, y]) => y)) - 14);
  const end = Math.min(l.width, l.crest[l.crest.length - 1][0] + 30);
  return { left: 0, top, width: end, height: Math.ceil(l.foot - top) };
}

/** Where the flames may go: room on both sides for a gust. */
export function flameRect(l: EmberScene): Rect {
  const [w, h] = [400 * l.s, 226 * l.s];
  return { left: l.fire.x - w * 0.46, top: l.fire.y + 18 * l.s - h, width: w, height: h };
}

/** The fire's own box: coals and flames. */
export const fireBox = (l: EmberScene): Rect => ({ left: l.fire.x - BED.rx * l.s, top: l.fire.y - 112 * l.s, width: BED.rx * 2 * l.s, height: 134 * l.s });

/** How near a point is to the fire, 1 at it, 0 from `reach` on (at scale 1). */
export function nearFire(l: EmberScene, x: number, y: number, reach: number): number {
  const d = Math.hypot(x - l.fire.x, (y - (l.fire.y - 40 * l.s)) * 1.05) / (l.s * reach);
  return clamp(1.25 - d * 1.25, 0, 1);
}
