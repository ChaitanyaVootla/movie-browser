/**
 * The lake as one flat sheet of water under the still's own horizon, seen by one camera, and where on this page a lamp may float.
 * A place on it is a screen x and `w`, its scale there: 1 on the near line, 0 at the horizon. Pure.
 */
import { clamp, type Rect, type Rng } from "../kit";

/** The still's own numbers, in shares of the picture. */
export const PICTURE_NAME = "geApSZDagp7679GPkrK4cq7dfxI";
export const PICTURE = { width: 1280, height: 720 };
const HORIZON = 0.634;
/** The boats and their lights stay the photograph's: nothing of ours goes there. */
const BOATS = { left: 0.45, right: 0.765, top: 0.62, bottom: 0.93 };

export interface Lake {
  width: number;
  height: number;
  phone: boolean;
  /** The camera: where it looks to, how high it hangs over the water, its focal length (all px). */
  cx: number;
  horizon: number;
  depth: number;
  focal: number;
  /** A lamp's radius on the near line. */
  unit: number;
  /** Our water ends here, and fades over so many px. */
  foot: number;
  soft: number;
  /** The photograph on the layer. */
  photo: Rect;
  /** The page's own fades over it: left edge, length, strength; where the bottom one ends and its length. */
  fade: readonly [number, number, number];
  dusk: readonly [number, number];
  boats: Rect;
  /** The rows of text: the water is quiet there and lamps are dimmed. */
  rows: readonly Rect[];
  ink: Rect | null;
}

export interface Measured {
  width: number;
  height: number;
  phone: boolean;
  photo: Rect;
  fade: readonly [number, number, number];
  dusk: readonly [number, number];
  rows: readonly Rect[];
  ink: Rect | null;
}

export function lakeOf(m: Measured, size: number): Lake {
  const { width, height, phone, photo } = m;
  const horizon = photo.top + photo.height * HORIZON;
  const under = m.rows.filter((r) => r.top > horizon + 40).reduce((a, r) => Math.min(a, r.top), height);
  // On a phone the lake runs on behind the logo and is gone before the tagline.
  const foot = phone ? under - 2 : height;
  const depth = phone ? Math.min(100, (foot - horizon) * 0.74) : (foot - horizon) * 0.72;
  const unit = (phone ? depth * 0.3 : Math.min(depth * 0.4, width * 0.085)) * size;
  const at = (u: number) => photo.left + photo.width * u;
  const top = photo.top + photo.height * BOATS.top;
  return {
    width, height, phone, horizon, depth, unit, foot, photo,
    cx: width / 2,
    focal: depth * 2.3,
    soft: phone ? 30 : 54,
    fade: m.fade,
    dusk: m.dusk,
    boats: { left: at(BOATS.left), top, width: photo.width * (BOATS.right - BOATS.left), height: photo.height * (BOATS.bottom - BOATS.top) },
    rows: m.rows,
    ink: m.ink,
  };
}

export const yOf = (l: Lake, w: number): number => l.horizon + l.depth * w;
export const wAt = (l: Lake, y: number): number => (y - l.horizon) / l.depth;
/** The nearest and the farthest water a lamp may stand on. */
export const nearest = (l: Lake): number => wAt(l, l.foot - (l.phone ? 16 : 26));
export const FARTHEST = 0.035;

/** A lamp's body on the screen: dish and flame. */
export function bodyOf(l: Lake, x: number, w: number, size = 1): Rect {
  const r = l.unit * w * size;
  return { left: x - r * 1.06, top: yOf(l, w) - r * 1.5, width: r * 2.12, height: r * 1.9 };
}

const apart = (a: Rect, b: Rect): number =>
  Math.max(b.left - (a.left + a.width), a.left - (b.left + b.width), b.top - (a.top + a.height), a.top - (b.top + b.height));

/** How far (px) a body keeps from text and the logo; negative over them. */
export function roomRound(l: Lake, body: Rect): number {
  let room = Infinity;
  for (const r of l.rows) room = Math.min(room, apart(body, r));
  if (l.ink) room = Math.min(room, apart(body, l.ink));
  return room;
}

/** 1 in the open, down to `least` where the lamp stands behind text. */
export function dimAt(l: Lake, x: number, w: number, least = 0.16): number {
  const room = roomRound(l, bodyOf(l, x, w));
  return least + (1 - least) * clamp((room + 12) / 20, 0, 1);
}

/** Whether a lamp may stay here: on the water, off the text, off the boats. */
export function isOpen(l: Lake, x: number, w: number, room = 6): boolean {
  const b = bodyOf(l, x, w);
  if (b.left < (l.phone ? 6 : l.width * 0.055) || b.left + b.width > l.width - 6 || w < FARTHEST || w > nearest(l)) return false;
  return roomRound(l, b) >= room && apart(b, l.boats) >= Math.min(room, 4);
}

/** The open place nearest to (x, w), looking sideways first. */
export function openNear(l: Lake, x: number, w: number): { x: number; w: number } {
  const at = clamp(w, FARTHEST * 1.4, nearest(l));
  let best = { x: clamp(x, l.unit, l.width - l.unit), w: at };
  let cost = Infinity;
  for (const f of [1, 0.86, 1.14, 0.7, 0.52, 1.3]) {
    const v = clamp(at * f, FARTHEST, nearest(l));
    for (let px = l.unit * v; px < l.width; px += 9) {
      const c = Math.abs(px - x) + Math.abs(yOf(l, v) - yOf(l, at)) * 1.6;
      if (c < cost && isOpen(l, px, v)) {
        cost = c;
        best = { x: px, w: v };
      }
    }
  }
  return best;
}

/** Which way (-1, 1) and how far (px) a body must go to be clear of the photograph's boats; 0 when it is. */
export function outOfBoats(l: Lake, x: number, w: number): number {
  const r = l.unit * w * 1.06;
  if (x + r < l.boats.left || x - r > l.boats.left + l.boats.width) return 0;
  const b = bodyOf(l, x, w);
  if (apart(b, l.boats) >= 0) return 0;
  const [left, right] = [l.boats.left - (b.left + b.width), l.boats.left + l.boats.width - b.left];
  return -left < right ? left : right;
}
/** The same side of the boats: nobody crosses them. */
export const sameSide = (l: Lake, a: number, b: number): boolean => a < l.boats.left + l.boats.width / 2 === b < l.boats.left + l.boats.width / 2;

export interface Station {
  x: number;
  w: number;
}
const NEAR = [1, 0.93, 1.05];
const MID = [0.6, 0.47, 0.7, 0.54];
const FAR = [0.3, 0.19, 0.13, 0.24, 0.1, 0.16, 0.075];

/** Where the evening's lamps lie: a few near ones in the clear, more of them the farther out, spread as wide as the page allows. */
export function stationsOf(l: Lake, rng: Rng): { near: Station[]; mid: Station[]; far: Station[] } {
  const taken: Station[] = [];
  const title = l.ink ? l.ink.left + l.ink.width : l.width * 0.35;
  const find = (w0: number): Station | null => {
    const w = Math.min(w0, nearest(l)) * (0.96 + rng() * 0.08);
    let best: Station | null = null;
    let score = -Infinity;
    for (let x = l.unit * w; x < l.width; x += 7) {
      if (!isOpen(l, x, w, 8)) continue;
      let gap = l.width * 0.17;
      for (const t of taken) {
        const side = Math.abs(t.x - x) - l.unit * (t.w + w) * 0.9;
        const deep = Math.abs(yOf(l, t.w) - yOf(l, w)) - l.unit * Math.max(t.w, w) * 0.55;
        gap = Math.min(gap, Math.max(side, deep * 0.9));
      }
      if (gap < 2) continue;
      // Nearer to the title is better: it is what they light.
      const s = gap - Math.abs(x - title) * 0.11 + rng() * 10;
      if (s > score) [score, best] = [s, { x, w }];
    }
    if (best) taken.push(best);
    return best;
  };
  const all = (ws: readonly number[]) => ws.map(find).filter((s): s is Station => s !== null);
  const near = all(l.phone || l.width < 1000 ? NEAR.slice(0, 2) : NEAR);
  return { near, mid: all(MID), far: all(FAR) };
}
