/** The way out and the three sheets that carry it (pure). All in css px of the hero. */
import { clamp, type Point, type Rect } from "../kit/geometry";

export interface Piece {
  a: Point;
  b: Point;
  sheet: number;
  /** Length of the way before this piece. */
  from: number;
}

export interface WayOut {
  pieces: Piece[];
  long: number;
}

/** Corner points and the sheet of the piece that begins there -> pieces. */
export function wayOf(points: readonly (readonly [x: number, y: number, sheet: number])[]): WayOut {
  const pieces: Piece[] = [];
  let long = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay, sheet] = points[i];
    const [bx, by] = points[i + 1];
    pieces.push({ a: { x: ax, y: ay }, b: { x: bx, y: by }, sheet, from: long });
    long += Math.hypot(bx - ax, by - ay);
  }
  return { pieces, long };
}

/** From a cell beside the title's second line through between both lines, up over the title and out by the window. */
export function planWay(ink: Rect, window: Rect, phone: boolean, under = false): WayOut {
  const mid = ink.top + ink.height * 0.503;
  const right = ink.left + ink.width;
  const u = ink.height / 180;
  const start: [number, number, number] = [ink.left + ink.width * 0.055, ink.top + ink.height * 0.8, 2];
  if (phone) {
    const x = window.left + window.width * 0.35;
    return wayOf([start, [start[0], mid, 2], [right + 26, mid, 1], [right + 26, ink.top - 9, 1], [x, ink.top - 9, 0], [x, window.top + window.height, 0]]);
  }
  if (under) {
    // The window is above the title: straight up to it.
    const sill = window.top + window.height;
    const low = Math.max(ink.top - 14, sill + 14);
    const middle = window.left + window.width / 2;
    const side = right + 24;
    if (Math.abs(middle - side) < window.width / 2) return wayOf([start, [start[0], mid, 2], [side, mid, 1], [side, low, 0], [side, sill, 0]]);
    return wayOf([start, [start[0], mid, 2], [side, mid, 1], [side, low, 1], [middle, low, 0], [middle, sill, 0]]);
  }
  const out = window.top + window.height * 0.62;
  const high = clamp(ink.top * 0.36, 26, ink.top - 60 * u);
  const low = ink.top - 24 * u;
  return wayOf([
    start, [start[0], mid, 2], [right + 24, mid, 2], [right + 24, low, 1], [ink.left + ink.width * 0.6, low, 1], [ink.left + ink.width * 0.6, high, 0],
    [right + 62, high, 1], [right + 62, Math.max(out, high + 40), 0], [window.left + 4, Math.max(out, high + 40), 0],
  ]);
}

export interface Sheet {
  x: number;
  y: number;
  turn: number;
  vx: number;
  vy: number;
  spin: number;
  /** 0 it lies on the wall .. 1 it is off. */
  lift: number;
}
export const flat = (): Sheet => ({ x: 0, y: 0, turn: 0, vx: 0, vy: 0, spin: 0, lift: 0 });

/** Further apart than this two pieces do not meet, css px. */
const MEETS = 5;
export const meets = (a: Sheet, b: Sheet): boolean => Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(a.turn - b.turn) * 160 < MEETS;

/** How far the light can go: up to the first place where two sheets do not meet. */
export function reach(way: WayOut, sheets: readonly Sheet[]): number {
  for (let i = 1; i < way.pieces.length; i++) {
    const [p, q] = [way.pieces[i - 1], way.pieces[i]];
    if (p.sheet !== q.sheet && !meets(sheets[p.sheet], sheets[q.sheet])) return q.from;
  }
  // The last one has to meet the window itself.
  const last = way.pieces[way.pieces.length - 1];
  return Math.hypot(sheets[last.sheet].x, sheets[last.sheet].y) < MEETS ? way.long : last.from;
}

/** Glides home by itself. True while it moves. */
export function glide(s: Sheet, dt: number): boolean {
  const k = 5.2;
  for (let left = Math.min(dt, 0.1); left > 0; left -= 0.008) {
    const h = Math.min(0.008, left);
    s.vx += (-k * k * s.x - 1.72 * k * s.vx) * h;
    s.vy += (-k * k * s.y - 1.72 * k * s.vy) * h;
    s.spin += (-k * k * s.turn - 1.72 * k * s.spin) * h;
    s.x += s.vx * h;
    s.y += s.vy * h;
    s.turn += s.spin * h;
  }
  if (Math.hypot(s.x, s.y) < 0.15 && Math.hypot(s.vx, s.vy) < 2 && Math.abs(s.turn) < 0.0005) {
    Object.assign(s, { x: 0, y: 0, turn: 0, vx: 0, vy: 0, spin: 0 });
    return false;
  }
  return true;
}
