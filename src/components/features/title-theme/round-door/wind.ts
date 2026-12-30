/** The wind over the hill, the ring of a blow, and the hand in the grass. Pure. */
import { clamp } from "../kit";
import { MAX_GUSTS } from "./common.glsl";

/** A wave through the grass: its front (px along the hill), strength, speed px a second (below 0 = to the left). */
export interface Gust {
  front: number;
  hard: number;
  speed: number;
}
/** A ring from a point. */
export interface Blow {
  x: number;
  y: number;
  far: number;
  hard: number;
  t: number;
}
export interface Wind {
  gusts: Gust[];
  blows: Blow[];
}
export const newWind = (): Wind => ({ gusts: [], blows: [] });
/** px a second; the shader knows the same number. */
const RING_SPEED = 520;
/** Seconds a blade needs to come to rest after the front has passed. */
const SETTLE = 3.4;

export function gust(w: Wind, width: number, height: number, hard: number, speed: number): void {
  const g = { front: speed > 0 ? -0.12 * width : 1.05 * width + 0.5 * height, hard, speed };
  w.gusts = [...w.gusts, g].slice(-MAX_GUSTS);
}
export function blow(w: Wind, x: number, y: number, hard: number): void {
  w.blows = [...w.blows, { x, y, far: 0, hard, t: 0 }].slice(-MAX_GUSTS);
}
export function stepWind(w: Wind, dt: number, width: number, height: number): void {
  for (const g of w.gusts) g.front += g.speed * dt;
  for (const b of w.blows) {
    b.far += RING_SPEED * dt;
    b.t += dt;
  }
  const gone = (g: Gust) => (g.speed > 0 ? g.front - width - 0.5 * height : -g.front) > Math.abs(g.speed) * SETTLE;
  if (w.gusts.some(gone)) w.gusts = w.gusts.filter((g) => !gone(g));
  if (w.blows.some((b) => b.t > 4.6)) w.blows = w.blows.filter((b) => b.t <= 4.6);
}
export const isCalm = (w: Wind): boolean => !w.gusts.length && !w.blows.length;

export const COLS = 72;
export const ROWS = 24;
/** Grid of springs over the hill: how far the grass is pushed aside and pressed down. */
export interface Sheet {
  /** push, press, their speeds: four numbers a cell. */
  cells: Float32Array;
  /** What the shader reads: push, press, 0, 0. */
  out: Float32Array;
  moving: boolean;
  rest: number;
}
export const newSheet = (): Sheet => ({ cells: new Float32Array(COLS * ROWS * 4), out: new Float32Array(COLS * ROWS * 4), moving: false, rest: 0 });
export interface Hand {
  /** In cells. */
  x: number;
  y: number;
  /** Its way since the last step, px a second. */
  vx: number;
  /** Cells it reaches: across and down. */
  wide: number;
  tall: number;
  /** 0..1: strokes over it, or digs in. */
  deep: number;
}
const STEP = 1 / 60;
/** The hand parts the grass to both sides and drags it along; let go, it springs back past its place and settles. */
export function stepSheet(s: Sheet, dt: number, hand: Hand | null): void {
  if (!hand && !s.moving) return;
  s.rest = Math.min(s.rest + dt, 0.1);
  let most = 0;
  let stepped = false;
  while (s.rest >= STEP) {
    s.rest -= STEP;
    stepped = true;
    most = 0;
    for (let j = 0, at = 0; j < ROWS; j++)
      for (let i = 0; i < COLS; i++, at += 4) {
        let push = 0;
        let press = 0;
        if (hand) {
          const [u, v] = [(i + 0.5 - hand.x) / hand.wide, (j + 0.5 - hand.y) / hand.tall];
          const d = u * u + v * v;
          if (d < 1) {
            const k = (1 - d) * (1 - d);
            press = k * hand.deep * 1.4;
            push = (clamp(u * 3.2, -1, 1) * 1.2 * hand.deep + clamp(hand.vx / 900, -1.1, 1.1)) * Math.sqrt(k);
          }
        }
        const held = press > 0.02;
        if (!held && !s.cells[at] && !s.cells[at + 1] && !s.cells[at + 2] && !s.cells[at + 3]) continue;
        // In the hand it follows at once; free it swings.
        const [stiff, drag] = held ? [420, 30] : [44, 3.4];
        for (let c = 0; c < 2; c++) {
          const want = c ? press : push;
          const speed = (s.cells[at + 2 + c] += ((want - s.cells[at + c]) * (c && !held ? 26 : stiff) - s.cells[at + 2 + c] * (c && !held ? 9 : drag)) * STEP);
          s.cells[at + c] += speed * STEP;
          most = Math.max(most, Math.abs(s.cells[at + c]), Math.abs(speed) * 0.12);
        }
        if (!held && Math.abs(s.cells[at]) + Math.abs(s.cells[at + 1]) + 0.1 * (Math.abs(s.cells[at + 2]) + Math.abs(s.cells[at + 3])) < 0.004) s.cells.fill(0, at, at + 4);
        s.out[at] = s.cells[at];
        s.out[at + 1] = Math.max(0, s.cells[at + 1]);
      }
  }
  if (stepped) s.moving = most > 0.006;
}
