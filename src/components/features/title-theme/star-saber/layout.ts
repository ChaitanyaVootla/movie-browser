/** Where everything is: the painting, the rock that goes on under the title, and the one free place for a blade as long as possible. Pure. */
import { clamp, lerp, smoothstep, type PictureSize, type Rect } from "../kit";

export const PICTURE_NAME = "zqkmTXzjkAgXmEWLRsY4UpTWCeo";
export const PICTURE: PictureSize = { width: 1600, height: 900 };

/** What the blade never stands in front of, in shares of the painting: the small ships and the moon, the mask and the people, the rock they stand on. */
const PEOPLE: readonly (readonly [l: number, t: number, r: number, b: number])[] = [
  [0.555, 0.19, 0.67, 0.48],
  [0.6, 0.05, 0.7, 0.24],
  [0.64, 0, 0.92, 0.72],
];
/** The painted ground's edge against the sky, share of the painting's height. */
const HORIZON = 0.613;

export interface HeroBox {
  width: number;
  height: number;
  phone: boolean;
  ink: Rect;
  /** The rows of words under the title. */
  rows: readonly Rect[];
  photo: Rect;
}

export interface StarScene extends HeroBox {
  /** Middle of the grip at rest, and where the blade points (radians, 0 = right, up is positive). */
  rest: { x: number; y: number; angle: number };
  /** px: the hilt, the blade, half the blade's width at the mouth. */
  hilt: number;
  blade: number;
  half: number;
  /** The ground's edge: its height left of x0 and right of x1. */
  ridge: { x0: number; x1: number; left: number; right: number };
  /** Down to here there is rock. */
  foot: number;
  /** Where the people begin, seen from the saber: it stands left of them (side 1) or right (-1). Under `floor` there is only rock again. */
  edge: number;
  side: 1 | -1;
  floor: number;
  /** All the words under the title. */
  words: Rect;
}

export const HILT_SHARE = 0.31;

const away = (r: Rect, x: number, y: number): number => Math.hypot(Math.max(r.left - x, 0, x - r.left - r.width), Math.max(r.top - y, 0, y - r.top - r.height));

const CELL = 6;
interface Stand {
  /** The pommel. */
  x: number;
  y: number;
  angle: number;
  length: number;
}

/** The longest saber that fits between `keep` (each with its own distance), rather leaning right by about 55 degrees than any other way. */
export function findStand(width: number, height: number, keep: readonly (readonly [Rect, number])[], longest: number, top: number): Stand | null {
  // What must stay free, as a coarse map: a blade is tried in a great many places.
  const [across, down] = [Math.ceil(width / CELL), Math.ceil(height / CELL)];
  const free = new Uint8Array(across * down);
  for (let j = 0; j < down; j++) {
    for (let i = 0; i < across; i++) {
      const [x, y] = [(i + 0.5) * CELL, (j + 0.5) * CELL];
      if (x > 14 && x < width - 14 && y > top && y < height - 6 && keep.every(([r, d]) => away(r, x, y) >= d)) free[j * across + i] = 1;
    }
  }
  let best: Stand | null = null;
  let most = 0;
  const step = Math.max(9, width / 90);
  const steps = Math.floor(longest / CELL);
  for (const deg of [38, 43, 48, 53, 58, 63, 68, 73, 78, 84, 100, 112, 124, 136, 148]) {
    const a = (deg * Math.PI) / 180;
    const [dx, dy] = [Math.cos(a), -Math.sin(a)];
    const like = 1 - 0.5 * Math.min(1, Math.abs(deg - 55) / 75);
    for (let y = height - 14; y > height * 0.2; y -= step) {
      for (let x = 18; x < width - 18; x += step) {
        let n = 0;
        while (n < steps && free[Math.floor(y / CELL + dy * n) * across + Math.floor(x / CELL + dx * n)]) n++;
        const length = (n - 1) * CELL;
        if (length * like <= most) continue;
        most = length * like;
        best = { x, y, angle: a, length };
      }
    }
  }
  return best;
}

const union = (rows: readonly Rect[]): Rect => {
  const left = Math.min(...rows.map((r) => r.left));
  const top = Math.min(...rows.map((r) => r.top));
  return { left, top, width: Math.max(...rows.map((r) => r.left + r.width)) - left, height: Math.max(...rows.map((r) => r.top + r.height)) - top };
};

export function sceneOf(box: HeroBox, size: number): StarScene | null {
  const { width, height, phone, ink, rows, photo } = box;
  const at = (u: number, v: number) => ({ x: photo.left + u * photo.width, y: photo.top + v * photo.height });
  const keep: (readonly [Rect, number])[] = [
    [ink, phone ? 12 : 30],
    ...rows.map((r) => [r, phone ? 12 : 24] as const),
    ...PEOPLE.map(([l, t, r, b]) => {
      const [a, z] = [at(l, t), at(r, b)];
      return [{ left: a.x, top: a.y, width: z.x - a.x, height: z.y - a.y }, phone ? 5 : 14] as const;
    }),
  ];
  const longest = Math.min(phone ? 330 : 720, height * 1.16) * size;
  const stand = findStand(width, phone ? Math.min(height, ink.top + 30) : height, keep, longest, phone ? 8 : 26);
  if (!stand || stand.length < (phone ? 110 : 190)) return null;
  const { angle, length } = stand;
  const right = stand.x > at(0.78, 0).x;
  const hilt = length * HILT_SHARE;
  // Beside the painting the ground goes on at the height the painter gave it; inside it, ours is the nearer rock.
  const horizon = photo.top + photo.height * HORIZON;
  const narrow = width < 1024;
  const near = phone ? photo.top + photo.height * 0.76 : Math.max(photo.top + photo.height * 0.735, narrow ? ink.top + ink.height * 0.72 : 0);
  return {
    ...box,
    rest: { x: stand.x + Math.cos(angle) * hilt * 0.5, y: stand.y - Math.sin(angle) * hilt * 0.5, angle },
    hilt,
    blade: length - hilt,
    half: hilt * (phone ? 0.047 : 0.0385),
    ridge: narrow ? { x0: 0, x1: width, left: near, right: near + (phone ? 6 : 14) } : { x0: photo.left - 40, x1: photo.left + photo.width * 0.42, left: horizon + 6, right: near },
    foot: phone ? Math.min(height, ink.top + ink.height + 96) : height,
    edge: at(right ? 0.925 : 0.6, 0).x,
    side: right ? -1 : 1,
    floor: at(0, 0.74).y,
    words: rows.length ? union(rows) : ink,
  };
}

export const ridgeAt = (s: StarScene, x: number): number => lerp(s.ridge.left, s.ridge.right, smoothstep(s.ridge.x0, s.ridge.x1, x));

/** The low eye that sees the rock: its lens (px), its height over the ground, the blade's distance. One unit is about the length of a hand and a half. */
export const EYE = { height: 0.74, blade: 2.5 } as const;
export const lensOf = (s: StarScene): number => (s.phone ? s.photo.height * 2.1 : s.height * 0.9);

/** A place on the hero at distance z, in the rock's own space (x right, y up from the ground, z away). */
export function toGround(s: StarScene, x: number, y: number, z: number): [number, number, number] {
  const f = lensOf(s);
  return [((x - s.width / 2) / f) * z, EYE.height - ((y - ridgeAt(s, x)) / f) * z, z];
}
/** How far away the flat ground is that one sees at (x, y). */
export const groundDistance = (s: StarScene, x: number, y: number): number => clamp((lensOf(s) * EYE.height) / Math.max(6, y - ridgeAt(s, x)), 1.6, 24);

/** Whether (x, y) is rock that may be cut: not under the words. */
export const onRock = (s: StarScene, x: number, y: number): boolean =>
  y > ridgeAt(s, x) + 5 && y < s.foot - 6 && !s.rows.some((r) => y > r.top - 26 && y < r.top + r.height + 26 && x < r.left + r.width + 20 && x > r.left - 20);
export const onInk = (s: StarScene, x: number, y: number, by = 0): boolean => x > s.ink.left - by && x < s.ink.left + s.ink.width + by && y > s.ink.top - by && y < s.ink.top + s.ink.height + by;

/** The ground's own picture starts here, a little over its edge, and is this high. */
export const landTop = (s: StarScene): number => Math.max(0, Math.floor(Math.min(s.ridge.left, s.ridge.right) - 40));
export const landHeight = (s: StarScene): number => Math.ceil(s.foot - landTop(s));

/** The nearest x to this one where a blade does not stand before the people. */
export const spared = (s: StarScene, x: number, y: number): number => (s.side > 0 ? Math.min(x, s.edge) : y < s.floor ? Math.max(x, s.edge) : x);
