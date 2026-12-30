/**
 * Pure: how the cloth is hung. A row of folds, each between two valleys; every valley has a place, a depth and the height
 * of the fold on its right, at ROWS heights from the top to the hem. `velvet.glsl.ts` bends the mesh with this table.
 */
import { createRng } from "../kit/rng";
import type { Stage } from "./stage";

/** Heights at which the cloth is known. */
export const ROWS = 12;
/** Folds are never pressed narrower than this, px. */
const THIN = 13;

export interface Cut {
  /** Folds; there is one valley more. */
  n: number;
  /** Per valley and height (`i + r * (n + 1)`): x px, depth px, height of the fold, how steep its sides are. */
  x: Float32Array;
  deep: Float32Array;
  high: Float32Array;
  steep: Float32Array;
  /** How far the crest leans over the valley beside it, px: some folds lie on their neighbour. */
  lean: Float32Array;
  /** Css y of every row. */
  y: Float32Array;
  /** The free edge never goes further than about this, css x. */
  far: number;
}

/** Widths of the folds, one after the other: never two alike side by side. */
const WIDTHS = [0.86, 1.18, 0.7, 1.32, 0.92, 0.62, 1.24, 0.8, 1.42, 0.74, 1.08, 0.66, 1.3, 0.9, 1.16, 0.6];
const ease = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function foldsFor(s: Stage): number {
  return Math.max(6, Math.min(24, Math.round((s.right - s.left) / (s.phone ? 47 : 57))));
}

export function cutCloth(s: Stage): Cut {
  const n = foldsFor(s);
  const rng = createRng(41);
  const all = (n + 1) * ROWS;
  const cut: Cut = { n, x: new Float32Array(all), deep: new Float32Array(all), high: new Float32Array(all), steep: new Float32Array(all), lean: new Float32Array(all), y: new Float32Array(ROWS), far: s.far };
  const wide = Array.from({ length: n }, (_, i) => WIDTHS[i % WIDTHS.length]);
  const sum = wide.reduce((a, b) => a + b, 0);
  const unit = (s.right - s.left) / sum;
  let at = s.left;
  for (let i = 0; i <= n; i++) {
    const w = (wide[Math.min(i, n - 1)] ?? 1) * unit;
    const f = i / n;
    const [a, b, c, d, e] = [rng(), rng(), rng(), rng(), rng()];
    // Some folds only begin further down, some lose themselves again.
    const born = a > 0.62 ? 0.1 + 0.4 * b : -1;
    const dies = a < 0.24 ? 0.35 + 0.3 * b : 2;
    for (let r = 0; r < ROWS; r++) {
      const v = r / (ROWS - 1);
      const y = s.top + (s.hem - s.top) * v;
      const k = i + r * (n + 1);
      cut.y[r] = y;
      const drift = Math.sin(v * (2.2 + 2.6 * c) + d * 6.3) * (2 + 5 * b) * (0.3 + v);
      // The free edge falls a little inwards from the top and swings out at the hem.
      const flare = s.rail ? 0 : f * f * f * (26 * v * v * v - 20 * (1 - v) * (1 - v) + 7 * Math.sin(v * 5.2 + 0.6));
      cut.x[k] = at + (i === 0 ? 0 : drift) + flare;
      const text = quietAt(s, at + w / 2, y);
      const grow = (0.72 + 0.4 * v) * (born < 0 ? 1 : 0.22 + 0.78 * ease(born, born + 0.4, v)) * (1 - 0.62 * ease(dies, dies + 0.35, v));
      cut.high[k] = Math.min(46, w * (0.62 + 0.26 * c)) * grow * (1 - 0.42 * text);
      cut.deep[k] = (d - 0.5) * 16 + Math.sin(v * 4 + a * 6.3) * 3;
      // Either it lies well over its neighbour or it stands free: never just touching.
      const over = i < n - 1 && e < 0.46;
      cut.steep[k] = over ? 0.34 : 0.1 + 0.42 * b;
      cut.lean[k] = over ? (e < 0.16 ? -1 : 1) * w * (0.2 + 0.12 * c) * (0.55 + 0.6 * v) * (1 - 0.35 * text) : (b - 0.5) * 3;
    }
    at += wide[i] * unit;
  }
  return cut;
}

/** 1 where something is written, 0 well off it. */
export function quietAt(s: Stage, x: number, y: number): number {
  const over = (r: { left: number; top: number; width: number; height: number }, soft: number) => {
    const dx = Math.max(r.left - x, 0, x - r.left - r.width);
    const dy = Math.max(r.top - y, 0, y - r.top - r.height);
    return 1 - ease(0, soft, Math.hypot(dx, dy));
  };
  return Math.max(over(s.logo, 46), over(s.text, 40));
}

/** Everything that moves about the cloth, added to its cut: what the shader reads. Two texels per valley and height. */
export function writeTable(cut: Cut, ux: Float32Array, uz: Float32Array, lag: Float32Array, out: Float32Array): void {
  const { n, x, deep, high, steep, lean, far } = cut;
  const cols = n + 1;
  // Out into the sky it goes harder and harder, and never as far as the two.
  const room = Math.max(4, far - x[n + (ROWS - 1) * cols]);
  const go = (u: number) => (u > room * 0.05 ? room * Math.tanh(u / room) : u);
  for (let r = 0; r < ROWS; r++) {
    let before = -1e6;
    for (let i = 0; i <= n; i++) {
      const k = i + r * cols;
      const o = k * 4;
      const own = Math.max(x[k] + go(ux[k]), before + THIN);
      before = own;
      out[o] = own;
      out[o + 1] = deep[k] + (Math.abs(uz[k]) > 3 ? 60 * Math.tanh(uz[k] / 60) : uz[k]);
      const next = i < n ? x[k + 1] + go(ux[k + 1]) - own : 1;
      const was = i < n ? x[k + 1] - x[k] : 1;
      // Pressed together a fold grows deeper, pulled apart it grows flat.
      const press = Math.max(0.35, Math.min(2.2, was / Math.max(THIN, next))) - 1;
      out[o + 2] = high[k] * (Math.abs(press) < 0.1 ? 1 + 0.7 * press - 0.105 * press * press : Math.pow(1 + press, 0.7));
      out[o + 3] = i < n ? lean[k] + (ux[k] + ux[k + 1]) * 0.12 : 0;
      const q = (k + cols * ROWS) * 4;
      out[q] = x[k];
      out[q + 1] = steep[k];
      out[q + 2] = 0;
      out[q + 3] = lag[i];
    }
  }
}

/** A value of the table at a place of the page: between the valleys and heights next to it. */
export function between(cut: Cut, field: Float32Array, x: number, y: number): number {
  const { n } = cut;
  const cols = n + 1;
  const f = Math.max(0, Math.min(ROWS - 1.001, ((y - cut.y[0]) / (cut.y[ROWS - 1] - cut.y[0])) * (ROWS - 1)));
  const r = Math.floor(f);
  const row = (q: number) => {
    let i = 0;
    while (i < n - 1 && cut.x[i + 1 + q * cols] < x) i++;
    const a = cut.x[i + q * cols];
    const t = Math.max(0, Math.min(1, (x - a) / (cut.x[i + 1 + q * cols] - a)));
    return field[i + q * cols] * (1 - t) + field[i + 1 + q * cols] * t;
  };
  return row(r) * (1 - (f - r)) + row(r + 1) * (f - r);
}
