/** Where ice may be: the title, the dark ground round it, never the words under it and never the man in the picture. Pure. */
import type { Point, Rect } from "../kit";
import { clamp } from "../kit/geometry";

/** The man and what he carries, in shares of the picture, clockwise from the brow. */
export const FIGURE: readonly (readonly [number, number])[] = [
  [0.262, 0.24], [0.27, 0.15], [0.3, 0.085], [0.338, 0.04], [0.385, 0.022], [0.445, 0.034], [0.485, 0.075], [0.518, 0.17], [0.53, 0.265], [0.549, 0.262],
  [0.553, 0.2], [0.568, 0.166], [0.588, 0.162], [0.618, 0.2], [0.672, 0.33], [0.715, 0.5], [0.744, 0.68], [0.76, 1], [0.356, 1], [0.342, 0.83],
  [0.346, 0.72], [0.374, 0.63], [0.392, 0.575], [0.362, 0.565], [0.334, 0.5], [0.322, 0.47], [0.29, 0.43], [0.292, 0.41], [0.266, 0.345],
];

export interface Room {
  /** The letters' box, the part of the layer the ice lives in, and what it stays out of (px on the layer). */
  ink: Rect;
  stage: Rect;
  keep: readonly Rect[];
  figure: readonly Point[] | null;
  /** Broken ice comes to rest here. */
  floor: number;
  /** Size of the ice against the 500 px title. */
  k: number;
  phone: boolean;
  /** Which end of the title carries most of the ice: 1 the right one, -1 the left one, where he stands behind the right. */
  heavy: 1 | -1;
}

export interface Measured {
  ink: Rect;
  width: number;
  height: number;
  words: readonly Rect[];
  figure: readonly Point[] | null;
  phone: boolean;
}

export function roomFor(m: Measured): Room {
  const { ink, words, phone } = m;
  const k = Math.max(phone ? 0.66 : 0.8, ink.width / 500);
  const under = words.filter((w) => w.top > ink.top + ink.height * 0.7).reduce((y, w) => Math.min(y, w.top), Infinity);
  const front = m.figure ? m.figure.reduce((x, p) => Math.min(x, p.x), Infinity) : Infinity;
  const free = front > ink.left + ink.width;
  const right = phone ? m.width : Math.min(m.width, free ? Math.max(ink.left + ink.width + 40 * k, front + 90 * k) : ink.left + ink.width + 330 * k);
  const pad = phone ? 3 : 7;
  const room: Room = {
    ink,
    stage: { left: 0, top: 0, width: Math.round(right), height: Math.round(m.height) },
    keep: words.map((w) => ({ left: w.left - pad, top: w.top - pad, width: w.width + pad * 2, height: w.height + pad * 2 })),
    figure: m.figure,
    floor: Math.min(Number.isFinite(under) ? under - 3 : m.height - 4, ink.top + ink.height + 34 * k),
    k,
    phone,
    heavy: 1,
  };
  // How much ice would find room over an end.
  const over = (from: number) => [0, 0.08, 0.16, 0.24].reduce((sum, s) => sum + clamp(clearance(room, ink.left + ink.width * (from + s), ink.top - 6 * k), 0, 20 * k), 0);
  if (over(0.76) < 12 * k && over(0) > 40 * k) room.heavy = -1;
  return room;
}

/** Where `x` is along the title: 0 at its light end, 1 at the one that carries most ice. */
export function along(room: Room, x: number): number {
  const u = (x - room.ink.left) / room.ink.width;
  return room.heavy > 0 ? u : 1 - u;
}
/** The other way round: px from a share. */
export const alongAt = (room: Room, share: number): number => room.ink.left + room.ink.width * (room.heavy > 0 ? share : 1 - share);

/** Signed distance to a polygon's edge: negative inside. */
export function polygonDistance(poly: readonly Point[], x: number, y: number): number {
  let d = Infinity;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    const [ex, ey, px, py] = [b.x - a.x, b.y - a.y, x - a.x, y - a.y];
    const t = clamp((px * ex + py * ey) / (ex * ex + ey * ey || 1), 0, 1);
    d = Math.min(d, Math.hypot(px - ex * t, py - ey * t));
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside;
  }
  return inside ? -d : d;
}

/** How far a point is from everything ice stays out of (0 or less: not allowed). */
export function clearance(room: Room, x: number, y: number): number {
  let d = Infinity;
  for (const r of room.keep) {
    const dx = Math.max(r.left - x, x - r.left - r.width);
    const dy = Math.max(r.top - y, y - r.top - r.height);
    d = Math.min(d, dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy));
  }
  if (room.figure) d = Math.min(d, polygonDistance(room.figure, x, y) - (room.phone ? 5 : 10));
  return d;
}
