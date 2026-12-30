/**
 * Pure: where everything is on this page. The logo's own letters in two lines, THE over PRESTIGE, as the film's other
 * lockup has them, so that a silk has something to lie on; the still's faces, which the silk never reaches; the hooks it
 * hangs from. Numbers of the still are shares of the picture, numbers of the logo its own pixels.
 */
import type { Rect } from "../kit";

export const PICTURE_NAME = "rCKq0x8pPsjHxdOihmEYNKlBkA4";
export const LOGO_NAME = "8QepLSaptL5sLhxagJy2pN0Nr6v";
export const LOGO_SIZE = { w: 4319, h: 385 };
/** Left, right, top, bottom of every letter in the logo. */
export const LETTER_BOXES: readonly (readonly [number, number, number, number])[] = [
  [0, 353, 8, 377], [424, 785, 8, 377], [876, 1204, 8, 377],
  [1311, 1670, 7, 377], [1715, 2108, 7, 377], [2143, 2489, 8, 377], [2519, 2878, 3, 382],
  [2894, 3272, 8, 377], [3322, 3423, 8, 377], [3475, 3910, 2, 383], [3975, 4319, 8, 377],
];
const CAP = 369;
const FOOT = 377;
/** Letters of the small first line. */
export const SMALL = 3;
const WIDE = 4319 - 1311;

/** The left outline of the two and the smoke: height, how far from the left (shares of the picture). */
const OUTLINE: readonly (readonly [number, number])[] = [[0, 0.49], [0.14, 0.488], [0.33, 0.508], [0.46, 0.525], [0.56, 0.548], [0.66, 0.6], [0.72, 0.6], [0.78, 0.68], [1, 0.7]];
/** Below this share of the picture there is no face any more. */
export const CHIN = 0.665;

export interface LetterBox {
  /** 0 = THE, 1 = PRESTIGE. */
  line: 0 | 1;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Its own pixels in the logo. */
  src: readonly [x: number, y: number, w: number, h: number];
}
/** How the edge of the silk is gathered on both sides of a hook. */
export interface Pleat {
  /** Points of the sheet on each side, and how wide they lie as a share of their flat width. */
  points: number;
  squeeze: number;
  /** Depth of a fold (cells) and points from one fold to the next. */
  depth: number;
  every: number;
  /** How the edge falls to the right. */
  tilt: number;
}
export interface Hook {
  u: number;
  x: number;
  y: number;
  /** Half the width it holds, px. */
  half: number;
  pleat: Pleat;
}
/** Points of the silk from left to right. */
export const ACROSS = 38;
/** A fold as deep as the cloth it takes up. */
const pleatOf = (points: number, squeeze: number, every: number, tilt: number): Pleat => ({ points, squeeze, every, tilt, depth: (every / 8) * Math.sqrt(Math.max(0.06, 1 - squeeze * squeeze)) });
export interface Stage {
  width: number;
  height: number;
  phone: boolean;
  /** Height of a letter of the big line. */
  cap: number;
  /** The boards each line stands on. */
  floors: readonly [number, number];
  letters: readonly LetterBox[];
  /** The still where we show it. */
  photo: Rect;
  /** The silk, flat, and the two points it hangs from on the last letter. */
  silk: { w: number; h: number };
  /** Where the faces are above the title: right of `x` the silk stays below `y`. */
  roof: { x: number; y: number } | null;
  hooks: readonly [Hook, Hook];
  /** Where a letter that was sent away comes up, and the boards there. */
  away: { x: number; floor: number };
  /** How far over the title its double stands. */
  stack: number;
  /** Where our canvas lies. */
  sheet: Rect;
}
export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  box: Rect;
  logo: Rect;
  rows: readonly Rect[];
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** How far right the silk may go at a height: up to the faces, never over them (below them it is `roof` that keeps it off). */
export function farAt(s: Pick<Stage, "photo" | "width" | "phone">, y: number): number {
  if (s.width < 960) return s.width + 60;
  const t = clamp((y - s.photo.top) / s.photo.height, 0, 1);
  let k = 1;
  while (k < OUTLINE.length - 1 && OUTLINE[k][0] < t) k++;
  const [a, b] = [OUTLINE[k - 1], OUTLINE[k]];
  return s.photo.left + s.photo.width * (a[1] + ((b[1] - a[1]) * clamp(t - a[0], 0, 1)) / (b[0] - a[0])) - (s.phone ? 3 : 10);
}

export function stageOf(m: Measured): Stage {
  const { width, height, phone, box, logo } = m;
  const over = box.left <= 0 || width < 960;
  const free = phone ? 4 : 68;
  const foot = logo.top + (logo.height * FOOT) / LOGO_SIZE.h;
  const left = logo.left;
  const small = 0.5;
  const gap = 0.17;
  let cap = Math.min(height * 0.152, (foot - free) / (1 + small + gap));
  if (phone) cap = Math.min(cap, (logo.width * CAP) / WIDE);
  else if (over) cap = Math.min(cap, ((width * 0.82 - left) * CAP) / WIDE);
  // Beside the faces: room for a hand's breadth of silk between the last letter and the cheek.
  for (let k = 0; k < 3 && !over; k++) cap = Math.min(cap, ((farAt({ photo: box, width, phone }, foot - cap * 0.5) - 34 - left) * CAP) / WIDE);
  const top = foot - cap;
  const scale = cap / CAP;
  // Where the picture is above the title, the chins end over the letters.
  const shrink = over && !phone ? Math.min(1, (top - cap * 0.17) / (box.height * CHIN)) : 1;
  const photo = { left: box.left + box.width * (1 - shrink), top: box.top, width: box.width * shrink, height: box.height * shrink };
  const upper = top - cap * gap;
  const letters = LETTER_BOXES.map(([x0, x1, y0, y1], i): LetterBox => {
    const line = i < SMALL ? 0 : 1;
    const k = line ? scale : scale * small;
    const from = line ? 1311 : 0;
    const base = line ? foot : upper;
    return { line, x: left + (x0 - from) * k, y: base - (FOOT - y0) * k, w: (x1 - x0) * k, h: (y1 - y0) * k, src: [x0, y0, x1 - x0, y1 - y0] };
  });
  const last = letters[letters.length - 1];
  const right = last.x + last.w;
  // It hangs beside the lines of text, or ends over them.
  const lines = m.rows.filter((r) => r.top > foot - 4 && r.left + r.width > last.x - cap * 0.16);
  const under = Math.min(height, ...lines.map((r) => r.top - (phone ? 3 : 0)));
  const big = phone ? 3 : over ? 3.4 : 3.8;
  const silk = { w: cap * big, h: Math.min(cap * (over ? 2.5 : 3.2), (under - top) * 1.05) };
  const chins = photo.top + photo.height * CHIN + 4;
  const roof = over ? { x: photo.left + photo.width * 0.47, y: chins } : null;
  // Gathered in two places, high on the right, with little slack between: long folds run from one to the other over the
  // letter and straight down below both. Its ends hang free, the left corner lowest.
  const cell = silk.w / (ACROSS - 1);
  const space = Math.min(width - 4, ...[0.8, 0.4, 0, -0.5, -1, -1.6].map((k) => farAt({ photo, width, phone }, top - cap * k))) - right;
  const fall = clamp(space - cap * 0.5, cap * 0.2, cap * 0.62);
  const at = (x: number, y: number) => ({ x, y: Math.max(y, roof?.y ?? 0) });
  // Right under the chins the edge cannot sag: there the first gather is as wide as the letter.
  const level = over && !phone;
  const half = level ? last.w / 2 + cap * 0.07 : cap * 0.13;
  const p = at(level ? last.x + last.w / 2 : last.x + cap * 0.06, top - cap * 0.2);
  const q = at(right + clamp(space - cap * 0.3, cap * 0.06, cap * 0.74), top - cap * (over ? 0.24 : 0.58));
  const loose = 2;
  const few = level ? Math.round(half / 0.86 / cell) : phone ? 2 : 3;
  const between = Math.max(4, Math.round((Math.hypot(q.x - fall / 2 - p.x - half, q.y - p.y) * (roof ? 1 : 1.06)) / cell));
  const many = clamp(Math.floor((ACROSS - 1 - loose - few * 2 - between - 3) / 2), 3, 7);
  const hooks: [Hook, Hook] = [
    { u: (loose + few) / (ACROSS - 1), ...p, half, pleat: pleatOf(few, half / (few * cell), 6, level ? 0 : -0.1) },
    { u: (loose + few * 2 + between + many) / (ACROSS - 1), ...q, half: fall / 2, pleat: pleatOf(many, fall / (many * 2 * cell), 6.6, roof ? 0 : 0.1) },
  ];
  const beside = right + cap * 0.45;
  const the = letters[SMALL - 1];
  const away = beside + cap * 1.2 < Math.min(width, farAt({ photo, width, phone }, foot - cap * 0.5)) ? { x: beside, floor: foot } : { x: the.x + the.w + cap * 0.3, floor: upper };
  // The double stays under the page's own bar and, where the picture is above the title, off the chins.
  const room = over ? Math.max(free, top - (photo.top + photo.height * CHIN) - 3) : free;
  const stack = clamp(over ? Math.min(room, top - cap * (small + 0.12) - free) : top - cap * (small + 0.12) - free, cap * 0.34, cap * 1.08);
  const edge = over ? width : Math.min(width, Math.round(photo.left + photo.width * 0.66));
  return { width, height, phone, cap, floors: [upper, foot], letters, photo, silk, roof, hooks, away, stack, sheet: { left: 0, top: 0, width: edge, height } };
}

/** The still's own box moved to where we want it: css `transform` with its corner as origin. */
export const moveOf = (s: Stage, box: Rect): string => `translate(${(s.photo.left - box.left).toFixed(2)}px, ${(s.photo.top - box.top).toFixed(2)}px) scale(${(s.photo.width / box.width).toFixed(5)})`;
