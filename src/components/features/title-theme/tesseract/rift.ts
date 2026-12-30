/**
 * How far space is torn open: per cell the px to the torn edge, positive in the opening. What the hand tore grows fast
 * and closes slowly from its edge inwards; the finale is one big circle round the cube. Pure.
 */
import { clamp, smoothstep } from "../kit/geometry";
import { toOutline, toTear, type Scene } from "./layout";

export const CELL = 8;
/** Further out than this nothing is known, px. */
const FLOOR = -90;
/** Px a second the edge comes home, after a moment. */
export const HEAL = 9;

export interface Rift {
  cols: number;
  rows: number;
  /** Per cell: px to the edge, px to what the hand tore, how new that is, how near the people (1 on them) or the page's words (-1) are. */
  out: Float32Array;
  rest: Float32Array;
  /** Nothing opens beyond this: the people. */
  most: Float32Array;
  hand: Float32Array;
  want: Float32Array;
  fresh: Float32Array;
  /** Anything the hand did still shows. */
  busy: boolean;
}

/** The greater of two, melted into each other over `k` px. */
export const melt = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};

export function createRift(s: Scene): Rift {
  const [cols, rows] = [Math.ceil(s.width / CELL) + 1, Math.ceil(s.height / CELL) + 1];
  const n = cols * rows;
  const make = (v: number) => new Float32Array(n).fill(v);
  const r: Rift = { cols, rows, out: new Float32Array(n * 4), rest: make(FLOOR), most: make(0), hand: make(FLOOR), want: make(FLOOR), fresh: make(0), busy: false };
  for (let i = 0; i < n; i++) {
    const [x, y] = [((i % cols) + 0.5) * CELL, (Math.floor(i / cols) + 0.5) * CELL];
    const people = toOutline(x, y, s.people);
    r.most[i] = people - 16;
    const words = Math.min(...s.rows.map((t) => Math.hypot(Math.max(t.left - x, 0, x - t.left - t.width), Math.max(t.top - y, 0, y - t.top - t.height))), 999);
    // At rest the words stand on the haze, all of them, and under the title it reaches from them down to the hero's foot.
    const under = Math.min(...s.rows.map((t) => Math.hypot(Math.max(t.left - x, 0, x - t.left - t.width), Math.max(t.top - y, 0))), 999);
    const [own, wide] = [s.round, s.sweep].map((list) => list.reduce((d, t) => melt(d, toTear(x, y, t), 44), FLOOR));
    r.rest[i] = Math.max(melt(-melt(-own, 17 - words, 30), -melt(-wide, 17 - under, 30), 44), FLOOR);
    r.out[i * 4 + 3] = 1 - smoothstep(0, 34, people) - (1 - smoothstep(0, 60, words)) * smoothstep(0, 34, people);
  }
  return r;
}

/** Tears it open along a line, `half` px to either side, `end` at its far end. */
export function tear(r: Rift, x0: number, y0: number, x1: number, y1: number, half: number, end = half): void {
  const reach = half - FLOOR;
  const [left, right] = [Math.min(x0, x1) - reach, Math.max(x0, x1) + reach].map((v) => clamp(Math.floor(v / CELL), 0, r.cols - 1));
  const [top, bottom] = [Math.min(y0, y1) - reach, Math.max(y0, y1) + reach].map((v) => clamp(Math.floor(v / CELL), 0, r.rows - 1));
  const line = { from: { x: x0, y: y0 }, to: { x: x1, y: y1 }, a: half, b: end };
  for (let j = top; j <= bottom; j++)
    for (let i = left; i <= right; i++) {
      const k = j * r.cols + i;
      const d = toTear((i + 0.5) * CELL, (j + 0.5) * CELL, line);
      if (d > r.want[k]) r.want[k] = d;
      if (d > -10) r.fresh[k] = Math.max(r.fresh[k], clamp((d + 10) / 16, 0, 1));
    }
  r.busy = true;
}

/** One step of opening and healing; `rush` times as fast. */
export function stepRift(r: Rift, dt: number, rush = 1): boolean {
  if (!r.busy) return false;
  const [grow, fade] = [1 - Math.exp(-dt * 13), Math.exp(-dt * 0.9)];
  let busy = false;
  for (let k = 0; k < r.want.length; k++) {
    if (r.want[k] <= FLOOR && r.fresh[k] === 0) continue;
    r.fresh[k] = r.fresh[k] < 0.01 ? 0 : r.fresh[k] * fade;
    // It holds for a moment, then its edge comes in.
    r.want[k] = Math.max(FLOOR, r.want[k] - dt * HEAL * rush * (rush > 1 ? 1 : 1 - smoothstep(0.25, 0.6, r.fresh[k])));
    r.hand[k] += (r.want[k] - r.hand[k]) * (r.want[k] > r.hand[k] ? grow : 1);
    if (r.hand[k] > -40 || r.fresh[k] > 0) busy = true;
  }
  if (!busy) [r.want, r.hand].forEach((a) => a.fill(FLOOR));
  r.busy = busy;
  return true;
}

/** Puts it together for the shader. `all`: radius of the finale's opening round x, y. */
export function writeRift(r: Rift, x: number, y: number, all: number): Float32Array {
  for (let k = 0; k < r.rest.length; k++) {
    let d = r.rest[k];
    if (r.busy) d = melt(d, r.hand[k], 26);
    const wide = all > 0 ? all - Math.hypot(((k % r.cols) + 0.5) * CELL - x, (Math.floor(k / r.cols) + 0.5) * CELL - y) : FLOOR;
    if (all > 0) d = melt(d, wide, 40);
    // Beside the people it ends softly, not in a corner.
    d = -melt(-d, -r.most[k], 20);
    r.out[k * 4] = clamp(d, FLOOR, 200);
    r.out[k * 4 + 1] = clamp(Math.min(Math.max(r.hand[k], wide - 34), r.most[k] - 16), FLOOR, 200);
    r.out[k * 4 + 2] = r.fresh[k];
  }
  return r.out;
}
