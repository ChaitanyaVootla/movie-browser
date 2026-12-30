/**
 * The snow itself: a height per cell (px, at the size of its place) and how broken it is there. What a hand does is kept
 * apart from the resting snow, as the deepest cut and the highest rim that any touch has made in a cell. Both are the
 * largest of many smooth stamps, so touching a place again never adds up: no stroke can pile up spikes.
 */
import { clamp } from "../kit";
import { driftHeight, groundY, type Scene } from "./layout";
import { noise, ridge } from "./noise";

export interface Box {
  i0: number;
  j0: number;
  i1: number;
  j1: number;
}

export interface Field {
  l: Scene;
  cols: number;
  rows: number;
  cell: number;
  /** Height and brokenness, one after the other: goes to the GPU as it is. */
  data: Float32Array;
  /** The field as the wind left it. */
  base: Float32Array;
  /** The base without its small waves: what a finger finds. */
  smooth: Float32Array;
  /** What hands have taken out and pushed up, px. */
  cut: Float32Array;
  pile: Float32Array;
  /** Both together, as steep as snow can lie. */
  lift: Float32Array;
  /** 0..1, softly uneven: no furrow and no rim is the same all along. */
  lump: Float32Array;
  /** What the hand has touched and what still has to go to the GPU. */
  scar: Box | null;
  dirty: Box | null;
  /** The bare ground's screen line per row, and the upper edge of the resting snow per column. */
  line: Float32Array;
  edge: Float32Array;
}

/** Powder comes to rest at 38 degrees. */
export const REPOSE = 0.78;
/** Nothing that a hand pushes up stands higher than this over the snow around it, px at 540. */
export const RIM_MAX = 11;
/** How far a rim reaches, in radii of the furrow. */
const OUT = 2.15;

const grow = (b: Box | null, i0: number, j0: number, i1: number, j1: number): Box =>
  b ? { i0: Math.min(b.i0, i0), j0: Math.min(b.j0, j0), i1: Math.max(b.i1, i1), j1: Math.max(b.j1, j1) } : { i0, j0, i1, j1 };

/** The low bank that has blown up against the feet of the letters, on our side of them. */
function bank(l: Scene, x: number, w: number, seed: number): number {
  const { ink, s } = l;
  const d = (w - l.stand + 16 * s) / (13 * s);
  if (Math.abs(d) > 2.6) return 0;
  const out = Math.max(0, ink.left - x, x - ink.left - ink.width) / (34 * s);
  return s * (3 + 10 * noise(x * 0.021, 3, seed + 41) ** 1.4 + 3 * noise(x * 0.085, 5, seed + 43)) * Math.exp(-d * d - out * out);
}

/** Builds the resting field, some rows at a time. */
export function* buildField(l: Scene, seed: number): Generator<void, Field, void> {
  const { cols, rows, cell, x0, d0 } = l.ground;
  const n = cols * rows;
  const f: Field = {
    l, cols, rows, cell, data: new Float32Array(n * 2), base: new Float32Array(n), smooth: new Float32Array(n),
    cut: new Float32Array(n), pile: new Float32Array(n), lift: new Float32Array(n), lump: new Float32Array(n), scar: null, dirty: null,
    line: Float32Array.from({ length: rows }, (_, j) => groundY(l.ground, j * cell)), edge: new Float32Array(cols).fill(1e9),
  };
  const u = l.s * l.swell;
  const { ink } = l;
  for (let j = 0; j < rows; j++) {
    const w = j * cell;
    // Further away the same shapes are smaller: two sizes, one fading into the next.
    const octave = (w / d0) * Math.LOG2E;
    const k = Math.floor(octave);
    const mix = octave - k;
    const far = Math.exp(-w / d0);
    for (let i = 0; i < cols; i++) {
      const x = x0 + i * cell;
      let long = 0;
      let wide = 0;
      for (let o = 0; o < 2; o++) {
        const part = o ? mix : 1 - mix;
        if (part < 0.01) continue;
        const z = 2 ** (k + o) / u;
        wide += part * (noise(x * z * 0.0034, w * z * 0.0048, seed + 1 + k + o) - 0.5);
        long += part * ridge(x * z, w * z, seed + 11 + k + o);
      }
      const big = driftHeight(l, x, w);
      // Level ground where the title stands and just in front of it: nothing hides its letters.
      const off = Math.max(0, ink.left - x, x - ink.left - ink.width) / (70 * l.s);
      const by = w > l.stand ? (w - l.stand) / (60 * l.s) : Math.max(0, l.stand - w - 46 * l.s) / (60 * l.s);
      const even = 1 - 0.94 * Math.exp(-off * off - by * by);
      const smooth = big + 46 * l.s * l.swell ** 0.75 * far * wide * even + bank(l, x, w, seed);
      const at = j * cols + i;
      f.smooth[at] = smooth;
      f.base[at] = smooth + 19 * l.s * l.swell ** -1.1 * (0.3 + 0.7 * far) * long * (0.12 + 0.88 * even);
      f.lump[at] = 0.65 * noise(x * 0.021, w * 0.024, seed + 31) + 0.35 * noise(x * 0.052, w * 0.055, seed + 33);
      f.data[at * 2] = f.base[at];
      f.edge[i] = Math.min(f.edge[i], f.line[j] - f.base[at]);
    }
    if (j % 6 === 5) yield;
  }
  f.dirty = { i0: 0, j0: 0, i1: cols - 1, j1: rows - 1 };
  return f;
}

/** Where a point of the screen meets the snow: the distance `w`, or null above its edge. */
export function pick(f: Field, x: number, y: number): number | null {
  const i = clamp(Math.round((x - f.l.ground.x0) / f.cell), 0, f.cols - 1);
  let last = f.line[0] - f.smooth[i];
  if (y >= last) return 0;
  for (let j = 1; j < f.rows; j++) {
    const line = f.line[j] - f.smooth[j * f.cols + i];
    if (line <= y) return (j - (y - line) / Math.max(0.001, last - line)) * f.cell;
    last = Math.min(last, line);
  }
  return null;
}

/** The screen line of the snow at a place. */
export function lineAt(f: Field, x: number, w: number): number {
  const i = clamp(Math.round((x - f.l.ground.x0) / f.cell), 0, f.cols - 1);
  const j = clamp(Math.round(w / f.cell), 0, f.rows - 1);
  return f.line[j] - f.data[(j * f.cols + i) * 2];
}

/** The same between the cells, and which way the snow falls there: for what rolls on it. */
export function slopeAt(f: Field, x: number, w: number): { y: number; dx: number; dw: number } {
  const u = clamp((x - f.l.ground.x0) / f.cell, 0, f.cols - 1.001);
  const v = clamp(w / f.cell, 0, f.rows - 1.001);
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [a, b] = [u - i, v - j];
  const at = (j * f.cols + i) * 2;
  const { data, cols, cell } = f;
  const [h00, h10, h01, h11] = [data[at], data[at + 2], data[at + cols * 2], data[at + cols * 2 + 2]];
  const h = (h00 * (1 - a) + h10 * a) * (1 - b) + (h01 * (1 - a) + h11 * a) * b;
  return { y: f.line[j] * (1 - b) + f.line[j + 1] * b - h, dx: ((h10 - h00) * (1 - b) + (h11 - h01) * b) / cell, dw: ((h01 - h00) * (1 - a) + (h11 - h10) * a) / cell };
}

/** Whether snow in front of a place hides what is there at the screen line `y`. */
export function hidden(f: Field, x: number, w: number, y: number): boolean {
  const i = clamp(Math.round((x - f.l.ground.x0) / f.cell), 0, f.cols - 1);
  for (let j = Math.min(f.rows - 1, Math.floor(w / f.cell) - 1); j >= 0; j--) if (f.line[j] - f.data[(j * f.cols + i) * 2] < y - 0.5) return true;
  return false;
}

/** The upper edge of the resting snow in one column. */
export const edgeAt = (f: Field, x: number): number => f.edge[clamp(Math.round((x - f.l.ground.x0) / f.cell), 0, f.cols - 1)];

/**
 * Presses one step of a furrow into the snow: a round bowl `depth` deep, and a soft rim around it, higher towards
 * (dx, dw). Returns how much snow it met that had not been moved yet.
 */
export function plough(f: Field, x: number, w: number, r: number, depth: number, dx: number, dw: number): number {
  const { cols, rows, cell, cut, pile, lump } = f;
  const [ci, cj, cr] = [(x - f.l.ground.x0) / cell, w / cell, r / cell];
  const reach = cr * (OUT + 0.25);
  const i0 = Math.max(0, Math.floor(ci - reach));
  const i1 = Math.min(cols - 1, Math.ceil(ci + reach));
  const j0 = Math.max(0, Math.floor(cj - reach));
  const j1 = Math.min(rows - 1, Math.ceil(cj + reach));
  if (i0 > i1 || j0 > j1) return 0;
  // Never steeper than snow can lie: the bowl's wall is at most 1.54 times depth by radius.
  const deep = Math.min(depth, (REPOSE * r) / 1.54);
  const high = Math.min(deep * 0.62, RIM_MAX * f.l.s, (REPOSE * r * (OUT - 0.9)) / Math.PI);
  let taken = 0;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const at = j * cols + i;
      const [a, b] = [(i - ci) / cr, (j - cj) / cr];
      const way = Math.hypot(a, b);
      const d = way * (1.12 - 0.24 * lump[at]);
      if (d < 1) {
        const to = deep * (1 - d * d) * (1 - d * d);
        if (to > cut[at]) {
          taken += to - cut[at];
          cut[at] = to;
        } else if (i > 0 && i < cols - 1 && j > 0 && j < rows - 1) {
          // Gone over again: the floor gets even, and nothing stays standing between two strokes.
          cut[at] += 0.3 * (1 - d * d) * ((cut[at - 1] + cut[at + 1] + cut[at - cols] + cut[at + cols]) / 4 - cut[at]);
        }
        pile[at] *= d * d;
      }
      if (d > 0.9 && d < OUT) {
        const bump = Math.sin((Math.PI * (d - 0.9)) / (OUT - 0.9));
        const ahead = (a * dx + b * dw) / Math.max(0.3, way);
        const to = high * bump * bump * (0.35 + 0.5 * lump[at] + 0.28 * Math.max(-0.4, ahead));
        if (to > pile[at]) pile[at] = to;
      }
    }
  }
  settle(f, i0, j0, i1, j1);
  return taken;
}

/**
 * Brings heights up to date with what hands have done there: a rim gives way where something was cut, what would stand
 * steeper than snow can lie comes down, and edges are round.
 */
function settle(f: Field, i0: number, j0: number, i1: number, j1: number): void {
  const { cols, rows, cell, data, base, cut, pile, lift } = f;
  const soft = 15 * f.l.s;
  const step = REPOSE * 0.88 * cell;
  const [a0, a1, b0, b1] = [Math.max(1, i0), Math.min(cols - 2, i1), Math.max(1, j0), Math.min(rows - 2, j1)];
  for (let j = b0; j <= b1; j++) {
    for (let at = j * cols + a0; at <= j * cols + a1; at++) {
      lift[at] = Math.min(pile[at] * Math.max(0, 1 - cut[at] / soft) - cut[at], lift[at - 1] + step, lift[at - cols] + step);
    }
  }
  for (let j = b1; j >= b0; j--) {
    for (let at = j * cols + a1; at >= j * cols + a0; at--) lift[at] = Math.min(lift[at], lift[at + 1] + step, lift[at + cols] + step);
  }
  for (let j = b0; j <= b1; j++) {
    let [left, here] = [column(lift, j * cols + a0 - 1, cols), column(lift, j * cols + a0, cols)];
    for (let i = a0; i <= a1; i++) {
      const at = j * cols + i;
      const right = column(lift, at + 1, cols);
      data[at * 2] = base[at] + (left + 2 * here + right) / 16;
      data[at * 2 + 1] = Math.min(1, (cut[at] + pile[at] * 0.7) / soft);
      [left, here] = [here, right];
    }
  }
  f.dirty = grow(f.dirty, i0, j0, i1, j1);
  f.scar = grow(f.scar, i0, j0, i1, j1);
}

const column = (lift: Float32Array, at: number, cols: number): number => lift[at - cols] + 2 * lift[at] + lift[at + cols];

/** The part of the screen that a change of these cells can show in, its shadow included: left, top, right, bottom. */
export function shownIn(f: Field, b: Box): [number, number, number, number] {
  let top = Infinity;
  let bottom = 0;
  for (let j = b.j0; j <= b.j1; j += 3) {
    for (let i = b.i0; i <= b.i1; i += 5) {
      const at = j * f.cols + i;
      top = Math.min(top, f.line[j] - Math.max(f.base[at], f.data[at * 2]));
      bottom = Math.max(bottom, f.line[j] - Math.min(f.base[at], f.data[at * 2]));
    }
  }
  const { x0 } = f.l.ground;
  const reach = 72 * f.l.s;
  return [x0 + b.i0 * f.cell - reach * 0.7, top - 34 * f.l.s, x0 + b.i1 * f.cell + reach * 0.7, bottom + reach];
}

/** Drifting snow fills what is hollow and takes what stands up, behind the front of a gust that blows towards `dir`. */
export function fill(f: Field, amount: number, front: number, dir: 1 | -1): void {
  const b = f.scar;
  if (!b || amount <= 0) return;
  const { cols, cut, pile } = f;
  const reach = Math.floor((front - f.l.ground.x0) / f.cell);
  const from = dir > 0 ? b.i0 : Math.max(b.i0, reach);
  const last = dir > 0 ? Math.min(b.i1, reach) : b.i1;
  if (from > last) return;
  const keep = Math.max(0, 1 - amount * 0.9);
  let left = 0;
  for (let j = b.j0; j <= b.j1; j++) {
    for (let at = j * cols + from; at <= j * cols + last; at++) {
      if (cut[at] === 0 && pile[at] === 0) continue;
      cut[at] = Math.max(0, cut[at] * keep - amount * 0.6);
      pile[at] = Math.max(0, pile[at] * keep - amount * 0.4);
      left = Math.max(left, cut[at], pile[at]);
    }
  }
  settle(f, from, b.j0, last, b.j1);
  f.scar = from === b.i0 && last === b.i1 && left === 0 ? null : b;
}
