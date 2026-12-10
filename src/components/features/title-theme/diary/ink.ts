/**
 * The ink's life, pure: how a line of ink is shown over time (wet, drying,
 * then soaking into the paper: its edges blur, it pales and is gone, the
 * paper round it darkened for a moment), the dip pen's width under the
 * visitor's hand, the stab's stain spreading through the paper fibres, the
 * drops running from it, and the draught under the page corners.
 */

import type { Rng } from "./script";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

export interface InkTiming {
  /** When the last ink went down (ms). */
  writeEnd: number;
  /** Quiet time before it starts to sink (ms). */
  hold: number;
  /** How long sinking in takes (ms). */
  soak: number;
}

export interface InkLook {
  /** Ink opacity, 0..1. */
  alpha: number;
  /** Blur of the ink, CSS px (soft even when fresh: ink bleeds into paper). */
  blur: number;
  /** The damp paper round it: opacity of a wide, soft copy. */
  damp: number;
  dampBlur: number;
  /** Fully gone: the group can be dropped. */
  done: boolean;
}

/** After the ink is gone the damp paper takes this long to dry (ms). */
export const DRY_AFTER = 800;

/**
 * Wet: full, barely soft. Holding: the damp halo dries back. Soaking: it blurs
 * from the edges (thin strokes vanish first, blots last), pales and is gone;
 * the paper darkens a little as it drinks, then dries.
 */
export function inkLook(now: number, timing: InkTiming, writing: boolean): InkLook {
  const soakStart = timing.writeEnd + timing.hold;
  if (writing || now < timing.writeEnd) return { alpha: 1, blur: 0.45, damp: 0.16, dampBlur: 2.2, done: false };
  if (now < soakStart) {
    const dry = clamp01((now - timing.writeEnd) / Math.max(1, timing.hold));
    return { alpha: 1, blur: 0.45 + 0.1 * dry, damp: 0.16 - 0.08 * smooth(dry), dampBlur: 2.2 + 0.6 * dry, done: false };
  }
  const u = clamp01((now - soakStart) / Math.max(1, timing.soak));
  const e = smooth(u);
  const end = soakStart + timing.soak;
  const dryU = clamp01((now - end) / DRY_AFTER);
  const damp = u < 1 ? 0.08 * (1 - 0.7 * e) + 0.14 * Math.sin(Math.PI * Math.min(1, e * 1.25)) : 0.024 * (1 - smooth(dryU));
  return {
    alpha: Math.pow(1 - e, 1.35),
    blur: 0.55 + 3.2 * Math.pow(e, 0.8),
    damp: Math.max(0, damp),
    dampBlur: 2.8 + 3.5 * e,
    done: u >= 1 && dryU >= 1,
  };
}

// ---- the visitor's pen ----------------------------------------------------------------

/** Dip-pen width (CSS px) for a hand moving at `speed` px/s: thick and wet when slow, thin when fast. */
export function penWidth(speed: number, scale: number): number {
  const wMin = 0.75 * scale;
  const wMax = 2.5 * scale;
  return wMin + (wMax - wMin) * Math.exp(-Math.max(0, speed) / 240);
}

/** A held pen pools ink: the blot's radius after `dwell` ms at one spot. */
export function blotRadius(dwell: number, scale: number): number {
  if (dwell < 120) return 0;
  return Math.min(3.6, 1.1 + 2.5 * (1 - Math.exp(-(dwell - 120) / 700))) * scale;
}

// ---- the stab: a stain wicking through paper ----------------------------------------

export interface StainField {
  /** Book-local box of the field (CSS px). */
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** Pixels per CSS px. */
  q: number;
  cols: number;
  rows: number;
  /** Seconds after the stab at which each pixel gets wet (Infinity = never). */
  arrival: Float32Array;
  /** 1 at the centre, 0 at the furthest reach. */
  centre: Float32Array;
  /** Fine fibre variation, 0.8..1. */
  fibre: Float32Array;
  /** Bloom length (s). */
  grow: number;
  cx: number;
  cy: number;
  R: number;
}

function hash(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/**
 * Where and when a stab's ink arrives. The front grows like liquid in paper
 * (r ~ sqrt(t), so it slows), unevenly: a few broad lobes, and fibre-scale
 * fingering stretched along the paper's grain.
 */
export function makeStainField(
  cx: number,
  cy: number,
  R: number,
  bottom: number,
  q: number,
  rng: Rng,
  grow = 2
): StainField {
  const x0 = cx - R * 1.3;
  const y0 = cy - R * 1.3;
  const w = R * 2.6;
  const h = Math.max(R * 2.6, bottom - y0 + 1);
  const cols = Math.max(2, Math.ceil(w * q));
  const rows = Math.max(2, Math.ceil(h * q));
  const n = cols * rows;
  const arrival = new Float32Array(n);
  const centre = new Float32Array(n);
  const fibre = new Float32Array(n);
  const seed = Math.floor(rng() * 1e6);
  const lobes = [1, 2, 3, 5].map((k) => ({ k, amp: (0.1 + rng() * 0.12) / Math.sqrt(k), ph: rng() * Math.PI * 2 }));
  const grain = rng() * Math.PI;
  const gc = Math.cos(grain);
  const gs = Math.sin(grain);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const x = x0 + (c + 0.5) / q;
      const y = y0 + (r + 0.5) / q;
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      const th = Math.atan2(dy, dx);
      let lobe = 0;
      for (const l of lobes) lobe += l.amp * Math.sin(l.k * th + l.ph);
      // Along the grain the noise is long, across it short: fibres.
      const u = (dx * gc + dy * gs) / R;
      const v = (-dx * gs + dy * gc) / R;
      const fing = valueNoise(u * 2.2, v * 7, seed) - 0.5 + (valueNoise(u * 5, v * 16, seed + 7) - 0.5) * 0.5;
      const reach = Math.max(0.3, 1 + lobe + fing * 0.55);
      const de = d / reach;
      arrival[i] = de > R ? Infinity : grow * (de / R) * (de / R);
      centre[i] = clamp01(1 - de / R);
      fibre[i] = 0.8 + 0.2 * valueNoise(x * 1.7, y * 0.6, seed + 13);
    }
  }
  return { x0, y0, w, h, q, cols, rows, arrival, centre, fibre, grow, cx, cy, R };
}

/** Ink density (0..1) of one field pixel at `t` s after the stab. */
export function stainDensity(f: StainField, i: number, t: number): number {
  const a = f.arrival[i] ?? Infinity;
  if (!(t > a)) return 0;
  const age = t - a;
  const wet = clamp01(age / 0.12);
  const body = 0.74 + 0.22 * (f.centre[i] ?? 0);
  // The moving front carries more ink; when the bloom stops, its last edge stays darker (a tide line).
  const front = 0.3 * Math.exp(-age / 0.3);
  const tide = 0.22 * clamp01((a / f.grow - 0.82) / 0.18) * smooth((t - f.grow + 0.5) / 0.5);
  return clamp01(wet * (body + front + tide) * (f.fibre[i] ?? 1));
}

/** Fills RGBA pixels of the field with the ink colour at density alpha. */
export function paintStain(f: StainField, t: number, out: Uint8ClampedArray, rgb: readonly [number, number, number]): void {
  const n = f.cols * f.rows;
  for (let i = 0; i < n; i++) {
    const a = stainDensity(f, i, t);
    const k = i * 4;
    out[k] = rgb[0];
    out[k + 1] = rgb[1];
    out[k + 2] = rgb[2];
    out[k + 3] = Math.round(a * 255);
  }
}

export interface Drip {
  x: number;
  y0: number;
  /** How far it runs before the paper stops it (CSS px). */
  len: number;
  /** When it starts (s after the stab). */
  start: number;
  tau: number;
  width: number;
  sway: number;
}

/** A few drops that leave the stain's lower edge and run toward the page's bottom edge. */
export function makeDrips(f: StainField, bottom: number, rng: Rng): Drip[] {
  const count = 2 + Math.floor(rng() * 2);
  const drips: Drip[] = [];
  for (let k = 0; k < count; k++) {
    const x = f.cx + (rng() - 0.5) * f.R * 1.1;
    const y0 = f.cy + f.R * (0.35 + rng() * 0.25);
    const room = Math.max(0, bottom - 1.5 - y0);
    drips.push({
      x,
      y0,
      len: room * (0.45 + rng() * 0.55),
      start: 0.45 + k * 0.28 + rng() * 0.3,
      tau: 0.45 + rng() * 0.35,
      width: 1.2 + rng() * 0.7,
      sway: (rng() - 0.5) * 2.4,
    });
  }
  return drips;
}

/** How far a drip's head has run at `t` s after the stab (decelerating as the paper drinks it). */
export function dripRun(d: Drip, t: number): number {
  if (t <= d.start) return 0;
  return d.len * (1 - Math.exp(-(t - d.start) / d.tau));
}

// ---- the draught under the page corners ---------------------------------------------

export interface Corner {
  lift: number;
  vel: number;
  /** Personal response and flutter. */
  gain: number;
  freq: number;
  phase: number;
}

export function makeCorners(rng: Rng): Corner[] {
  return [0, 1, 2, 3].map(() => ({ lift: 0, vel: 0, gain: 0.55 + rng() * 0.45, freq: 1.2 + rng() * 0.9, phase: rng() * 6.28 }));
}

/**
 * One step of the corners' springs: the draught (0..1, from the scroll's
 * speed) lifts them by their own gain with a slow flutter; they settle back
 * with a little overshoot. A corner cannot go below its page.
 */
export function stepCorners(corners: Corner[], draught: number, t: number, dt: number): boolean {
  let moving = false;
  for (const c of corners) {
    const target = draught * c.gain * (0.8 + 0.2 * Math.sin(t * c.freq * Math.PI * 2 + c.phase));
    const acc = 160 * (target - c.lift) - 14 * c.vel;
    c.vel += acc * dt;
    c.lift += c.vel * dt;
    if (c.lift < 0) {
      c.lift = 0;
      c.vel = Math.max(0, c.vel);
    }
    if (c.lift > 1) {
      c.lift = 1;
      c.vel = Math.min(0, c.vel);
    }
    if (c.lift > 0.002 || Math.abs(c.vel) > 0.01 || target > 0.002) moving = true;
  }
  return moving;
}
