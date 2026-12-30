/**
 * Where everything is: the picture (moved clear of the title where they would meet), the wall that goes on from it,
 * the lamp and the letters. Pure. Traced on this still; another still needs a new trace.
 */
import { clamp, type Rect } from "../kit";

export const PICTURE = { width: 3840, height: 2160 };
export const PICTURE_NAME = "mLOQk7w3a1ac5HnxyeC9bhO4Eru";
/** The split in the door, [left, right] in shares of the picture's width, at 0, 1/16 ... 1 of its height. */
export const SPLIT: readonly (readonly [number, number])[] = [
  [0.355, 0.682], [0.347, 0.684], [0.3455, 0.686], [0.3425, 0.688], [0.342, 0.689], [0.3495, 0.688], [0.3515, 0.687], [0.35, 0.685], [0.348, 0.682],
  [0.3515, 0.679], [0.351, 0.677], [0.348, 0.674], [0.35, 0.669], [0.3455, 0.665], [0.343, 0.665], [0.343, 0.671], [0.343, 0.667],
];
/** His face: what the title, the lamp and every shadow keep clear of. */
export const FACE = { left: 0.342, right: 0.69, chin: 0.915 };
/** Seconds the lamp needs to and fro. A cord of 1.4 m. */
export const PERIOD = 2.37;
const NAVBAR = 64;
/** The lamp from the end of its cord to the lowest glass, in shade radii. */
export const LAMP_HEIGHT = 1.44;
/** The glowing wire below the end of the cord, in shade radii. */
export const WIRE_AT = 1.1;

export interface Hang {
  /** The end of the cord at rest and how far before the wall. */
  x: number;
  y: number;
  z: number;
  cord: number;
  /** Radius of the shade. */
  size: number;
}

export interface Scene {
  width: number;
  height: number;
  phone: boolean;
  pic: Rect;
  /** The page's own picture stays and is seen through the split; false = we hang it elsewhere and draw it. */
  through: boolean;
  /** How far to the right the wall is drawn. */
  wide: number;
  /** Where the split ends below him and the wood is whole again (share of the picture's height); 9 = below the page. */
  closes: number;
  ink: Rect;
  /** The letters stand this far before the wall, front and back. */
  stand: [number, number];
  lamp: Hang;
  /** The lamp stays in here, however it is pulled. */
  reach: Rect;
  rows: Rect[];
}

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  /** The picture as the page shows it. */
  shown: Rect;
  ink: Rect;
  rows: Rect[];
}

/** The picture's place: the page's own, or further right, or smaller and above the title. */
export function hangPicture({ width, phone, shown, ink }: Measured): { pic: Rect; through: boolean; closes: number } {
  const clear = ink.left + ink.width + 26;
  if (phone) return { pic: shown, through: true, closes: 0.9 };
  if (shown.left + FACE.left * shown.width >= clear) return { pic: shown, through: true, closes: 9 };
  const left = clear - FACE.left * shown.width;
  if (left + FACE.right * shown.width <= width - 6) return { pic: { ...shown, left }, through: false, closes: 9 };
  // An upright window: he looks out above the title, on the right.
  const h = Math.min(shown.height, (ink.top - 12) / FACE.chin);
  const w = (h * PICTURE.width) / PICTURE.height;
  return { pic: { left: width - 24 - FACE.right * w, top: 0, width: w, height: h }, through: false, closes: 0.93 };
}

export function placeScene(m: Measured, sway: number): Scene | null {
  const { width, height, phone, ink } = m;
  if (width < 300 || ink.width < 120 || ink.height < 20) return null;
  const { pic, through, closes } = hangPicture(m);
  const face = pic.left + FACE.left * pic.width;
  const above = ink.top - (phone ? 14 : NAVBAR);
  const size = phone ? clamp(ink.height * 0.44, 15, 21) : clamp((above - 16) / (LAMP_HEIGHT + 0.12), 26, ink.height * 0.54 * clamp(Math.sqrt(width / 1440), 1, 1.2));
  const gap = phone ? 15 : clamp(above - size * LAMP_HEIGHT - 4, 10, 26);
  const y = ink.top - gap - size * LAMP_HEIGHT;
  // On a narrow page it hangs between the edge and his face.
  const x = phone ? clamp(face * 0.44, size + 14, face - size * 2) : Math.min(ink.left + ink.width * 0.47, face - size * (sway + 1.6));
  const z = size * 2.5;
  const room = phone ? size * 1.15 : size * 1.5;
  return {
    width, height, phone, pic, through, closes, ink,
    wide: Math.ceil(through && !phone ? Math.min(width, pic.left + 0.36 * pic.width) : width),
    stand: [ink.height * 0.35, ink.height * 0.42],
    lamp: { x, y, z, cord: size * 12.2, size },
    reach: { left: size, top: phone ? 0 : 30, width: face - room - size, height: ink.top + ink.height + size * 0.4 - (phone ? 0 : 30) },
    rows: m.rows,
  };
}

/** Left and right side of the split at height `v` of the picture. */
export function splitAt(v: number): [number, number] {
  const f = clamp(v, 0, 1) * (SPLIT.length - 1);
  const i = Math.min(SPLIT.length - 2, Math.floor(f));
  const k = f - i;
  return [SPLIT[i][0] * (1 - k) + SPLIT[i + 1][0] * k, SPLIT[i][1] * (1 - k) + SPLIT[i + 1][1] * k];
}

/** Whether a spot is bare wood (not the opening, not him). */
export function onWood(s: Scene, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x > s.width || y > s.height) return false;
  const v = (y - s.pic.top) / s.pic.height;
  if (v > s.closes) return true;
  const u = (x - s.pic.left) / s.pic.width;
  const [a, b] = splitAt(v);
  return u < a || u > b;
}
