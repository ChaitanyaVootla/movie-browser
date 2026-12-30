/**
 * Lightning along a guide line. The channel of a real flash is bent at every scale
 * (steps of 50 m up to bends of kilometres), so the offsets are straight-line noise
 * in octaves: kinks, never waves. The slow octaves belong to the bolt (they drift with
 * `phase`), the small ones to the strike: a re-strike follows the old channel and crackles.
 */
import type { Rng } from "../kit";
import { addSegment, type Segments } from "./segments";

export interface BoltStyle {
  /** Half thickness of the bright core, px. */
  width: number;
  gain: number;
  /** 0 gold .. 1 red. */
  hue: number;
  /** Bend, as a share of each octave's length [0.2]. */
  rough: number;
  /** Seed of the slow bends, and how far they have drifted. */
  seed: number;
  phase: number;
  /** Longest bend, px. */
  bend: number;
  /** Twigs per 100 px. */
  twigs: number;
  /** Mean twig length, px. */
  twigLen: number;
  /** Gain and width left at the far end, 0..1. */
  tail: number;
  /** Pull the ends onto the guide. */
  pinStart?: boolean;
  pinEnd?: boolean;
}

/** Straight-line noise from a table: a run asks for tens of thousands of values a second. */
const MASK = 4095;
const NOISE = Float32Array.from({ length: MASK + 1 }, (_, i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
});
const seedOf = (x: number) => Math.floor(x * 977);
function kink(seed: number, x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const at = i * 1597 + seed;
  return NOISE[at & MASK] * (1 - f) + NOISE[(at + 1597) & MASK] * f;
}

/** Points x, y, depth. */
export type Guide = number[];

/** One buffer per level: a twig is struck while its parent is still being read. */
const steps: Float32Array[] = [];
/** Writes the guide at even steps of about `step` px; returns how many points. */
function evenly(guide: Guide, step: number, level: number): number {
  let long = 0;
  for (let i = 3; i < guide.length; i += 3) long += Math.hypot(guide[i] - guide[i - 3], guide[i + 1] - guide[i - 2]);
  const room = (Math.ceil(long / step) + 3) * 3;
  if (!steps[level] || steps[level].length < room) steps[level] = new Float32Array(room * 2);
  const out = steps[level];
  let n = 0;
  const put = (x: number, y: number, d: number) => {
    out[n++] = x;
    out[n++] = y;
    out[n++] = d;
  };
  put(guide[0], guide[1], guide[2]);
  let left = step;
  for (let i = 3; i < guide.length; i += 3) {
    const [ax, ay, ad] = [guide[i - 3], guide[i - 2], guide[i - 1]];
    const [dx, dy, dd] = [guide[i] - ax, guide[i + 1] - ay, guide[i + 2] - ad];
    const len = Math.hypot(dx, dy);
    let at = left;
    for (; at <= len; at += step) put(ax + (dx * at) / len, ay + (dy * at) / len, ad + (dd * at) / len);
    left = at - len;
  }
  const m = guide.length;
  if (left < step * 0.6 || n < 6) put(guide[m - 3], guide[m - 2], guide[m - 1]);
  return n / 3;
}

const STEP = 5;

export function strike(o: Segments, guide: Guide, rng: Rng, style: BoltStyle, level = 0): void {
  if (guide.length < 6) return;
  const step = level ? STEP * 1.3 : STEP;
  const n = evenly(guide, step, level);
  const g = steps[level];
  const total = (n - 1) * step;
  const salt = rng() * 1000;
  const { rough, bend, seed, phase } = style;
  const mid = Math.max(16, bend * 0.36);
  // The slow bends change shape over `phase` instead of jumping.
  const [p1, p2] = [Math.floor(phase), Math.floor(phase * 1.7)];
  const [f1, f2] = [phase - p1, phase * 1.7 - p2];
  const [a1, b1] = [seedOf(seed + p1 * 7.31), seedOf(seed + (p1 + 1) * 7.31)];
  const [a2, b2] = [seedOf(seed + 3.7 + p2 * 7.31), seedOf(seed + 3.7 + (p2 + 1) * 7.31)];
  const [s1, s2, s3, s4] = [seedOf(salt), seedOf(salt + 9.1), seedOf(salt + 21.3), seedOf(salt + 40)];
  let [px, py] = [0, 0];
  let [pw, pg] = [0, 0];
  let nextTwig = twigGap(rng, style.twigs);
  for (let i = 0; i < n; i++) {
    const j = Math.min(n - 1, i + 1) * 3;
    const k = Math.max(0, i - 1) * 3;
    let tx = g[j] - g[k];
    let ty = g[j + 1] - g[k + 1];
    const l = Math.sqrt(tx * tx + ty * ty) || 1;
    tx /= l;
    ty /= l;
    const s = i * step;
    const near = Math.min(style.pinStart ? s : Infinity, style.pinEnd ? total - s : Infinity);
    const pin = Math.min(1, near / bend);
    const small = rough * Math.min(1, near / 9);
    const slow = kink(a1, s / bend) * (1 - f1) + kink(b1, s / bend) * f1;
    const middle = kink(a2, s / mid) * (1 - f2) + kink(b2, s / mid) * f2;
    const off = rough * (pin * bend * slow + Math.min(1, pin * 2) * mid * middle) + small * (13 * kink(s1, s / 13) + 6.5 * kink(s2, s / 6));
    const slip = small * 7 * kink(s3, s / 8);
    const x = g[i * 3] - ty * off + tx * slip;
    const y = g[i * 3 + 1] + tx * off + ty * slip;
    const fade = 1 - ((1 - style.tail) * s) / (total || 1);
    // A channel is not evenly bright: it beads.
    const bead = 0.72 + 0.5 * Math.abs(kink(s4, s / 17));
    const w = style.width * (0.55 + 0.45 * fade) * (0.85 + 0.3 * bead);
    const gain = style.gain * fade * bead;
    const depth = g[i * 3 + 2];
    if (i > 0) addSegment(o, px, py, x, y, pw, w, pg, gain, style.hue, depth);
    px = x;
    py = y;
    pw = w;
    pg = gain;
    if (level < 2 && s > nextTwig && s < total - 8) {
      nextTwig = s + twigGap(rng, style.twigs);
      twig(o, x, y, tx, ty, depth, rng, { ...style, gain: gain * (0.42 + 0.3 * rng()), width: w * 0.62 }, level);
    }
  }
}

const twigGap = (rng: Rng, per100: number) => (per100 <= 0 ? Infinity : (-Math.log(1 - rng() * 0.98) * 100) / per100 + 5);
/** A side channel: leaves at 20 to 60 degrees, forks again, thins out to nothing. */
function twig(o: Segments, x: number, y: number, tx: number, ty: number, depth: number, rng: Rng, style: BoltStyle, level: number): void {
  const len = style.twigLen * (0.3 - 0.9 * Math.log(1 - rng() * 0.9));
  const side = rng() < 0.5 ? -1 : 1;
  let a = Math.atan2(ty, tx) + side * (0.35 + rng() * 0.75);
  const guide: Guide = [x, y, depth];
  const parts = Math.max(2, Math.round(len / 11));
  for (let i = 0; i < parts; i++) {
    a += (rng() - 0.5) * 0.7 - side * 0.05;
    x += (Math.cos(a) * len) / parts;
    y += (Math.sin(a) * len) / parts;
    guide.push(x, y, depth);
  }
  strike(o, guide, rng, { ...style, seed: rng() * 99, bend: Math.max(12, len * 0.4), tail: 0.04, twigs: style.twigs * 0.8, twigLen: len * 0.42, pinStart: true, pinEnd: false }, level + 1);
}
