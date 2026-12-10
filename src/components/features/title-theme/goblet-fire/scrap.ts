/**
 * The scrap of parchment the Goblet throws when it chooses: its flight (thrown
 * up out of the fire, an arc, then the see-saw flutter of a light leaf down
 * beside the title) and its burn (the fire eats it from the torn edges
 * inward; it goes out as a dark curl and fades).
 *
 * The flight borrows the feather's idea (a carrier the air moves, plus a
 * pendulum swing that stalls at its ends); the burn borrows the Joker card's
 * arrival field and its value noise (imported read-only), but keeps the char.
 * Pure apart from the RGBA buffers it writes.
 */

import { valueNoise } from "../joker-card/burn";
import type { Rng } from "./flame";

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Seconds: in flight, burning; then it goes out and fades. */
export const SCRAP_LIFE = { burn: 3.1, out: 0.5, fade: 0.8 } as const;
export const SCRAP_TOTAL = SCRAP_LIFE.burn + SCRAP_LIFE.out + SCRAP_LIFE.fade;

export interface ScrapFlight {
  born: number;
  /** Carrier position and velocity, hero px. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Where it comes down (beside the title). */
  landX: number;
  landY: number;
  /** Swing phase and its rate (rad/s). */
  phase: number;
  rate: number;
  /** Swing half-width, px, when fully fluttering. */
  swing: number;
  /** Spin while it is thrown, rad. */
  spin: number;
  spinV: number;
  /** The scrap's width, px. */
  size: number;
  /** The flame's height, px: the scale of the throw. */
  h: number;
  seed: number;
}

export interface ScrapPose {
  x: number;
  y: number;
  /** Rotation in the picture plane and the flutter's tip toward / away (rad). */
  rot: number;
  tilt: number;
  /** The burn's progress 0..1, the flame line's heat 0..1, how dark the remnant has gone 0..1, opacity. */
  burn: number;
  heat: number;
  dark: number;
  alpha: number;
  /** The curl: the scrap shrinks and cups as it burns. */
  curlX: number;
  curlY: number;
}

/** Thrown from (x, y) (the flame's body) toward the landing spot. */
export function throwScrap(
  x: number,
  y: number,
  flameH: number,
  land: { x: number; y: number },
  size: number,
  rng: Rng,
  now: number
): ScrapFlight {
  const dir = land.x >= x ? 1 : -1;
  return {
    born: now,
    x,
    y,
    vx: dir * flameH * lerp(0.9, 1.3, rng()),
    vy: -flameH * lerp(2.4, 2.65, rng()),
    landX: land.x,
    landY: land.y,
    phase: rng() * Math.PI * 2,
    rate: lerp(4.2, 5.4, rng()),
    swing: size * lerp(0.8, 1.1, rng()),
    spin: 0,
    spinV: dir * lerp(5, 8, rng()),
    size,
    h: flameH,
    seed: Math.floor(rng() * 1e6),
  };
}

/**
 * One step of the flight (dt seconds). Thrown: gravity and air drag; once it
 * falls it relaxes toward a slow terminal fall and drifts to the landing spot,
 * while the swing grows.
 */
export function stepScrap(f: ScrapFlight, dt: number): void {
  const g = f.h * 3.4;
  const flutter = flutterOf(f);
  // Thrown: plain ballistics with light drag. Falling: the air holds it.
  // It slows as it nears where it comes down, and drifts there while it goes out.
  const terminal = f.h * 1.1 * clamp(0.22 + (f.landY - f.y) / (f.h * 0.8), 0.22, 1);
  const ax = (f.landX - f.x) * 1.4 * flutter - f.vx * lerp(0.4, 2.4, flutter);
  let ay = g - f.vy * 0.3;
  if (flutter > 0) ay = lerp(ay, (terminal - f.vy) * 3 + (f.landY - f.y) * 0.4, flutter);
  f.vx += ax * dt;
  f.vy += ay * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  // The phase slows near the swing's ends: it stalls, tips and slides back.
  const stall = 0.45 + 0.55 * Math.abs(Math.cos(f.phase));
  f.phase += f.rate * stall * dt * (0.4 + 0.6 * flutter);
  f.spin += f.spinV * dt;
  f.spinV *= Math.exp(-dt * 1.8);
}

/** 0 while it climbs, 1 once it is falling at its flutter speed. */
function flutterOf(f: ScrapFlight): number {
  return clamp((f.vy + f.h * 0.3) / (f.h * 0.9), 0, 1);
}

export function scrapPose(f: ScrapFlight, now: number): ScrapPose {
  const age = now - f.born;
  const flutter = flutterOf(f);
  const amp = f.swing * flutter;
  const s = Math.sin(f.phase);
  // Through the bottom of each arc it is lowest; at the ends it rises a little.
  const x = f.x + amp * s;
  const y = f.y - amp * 0.28 * s * s;
  const rot = f.spin * (1 - flutter) + Math.cos(f.phase) * 0.55 * flutter;
  const tilt = Math.cos(f.phase) * 0.9 * flutter;
  const burn = clamp(age / SCRAP_LIFE.burn, 0, 1);
  const outT = clamp((age - SCRAP_LIFE.burn) / SCRAP_LIFE.out, 0, 1);
  const fadeT = clamp((age - SCRAP_LIFE.burn - SCRAP_LIFE.out) / SCRAP_LIFE.fade, 0, 1);
  // It catches in a fifth of a second, burns, then the line dies.
  const heat = clamp(age / 0.2, 0, 1) * (1 - outT);
  return {
    x,
    y,
    rot,
    tilt,
    burn,
    heat,
    dark: outT,
    alpha: 1 - fadeT * fadeT * (3 - 2 * fadeT),
    curlX: 1 - 0.28 * burn - 0.12 * outT,
    curlY: 1 - 0.16 * burn - 0.14 * outT,
  };
}

export function scrapDone(f: ScrapFlight, now: number): boolean {
  return now - f.born >= SCRAP_TOTAL;
}

// ---- the burn ---------------------------------------------------------------------------

export interface ScrapField {
  w: number;
  h: number;
  /** Arrival "time" per pixel: 0 on the torn edge, larger inward. */
  t: Float32Array;
  max: number;
}

/**
 * The fire's arrival over the scrap: distance from the edge of the paper (its
 * alpha, from the torn outline in `art`), roughened by value noise so the
 * line is ragged and runs faster along some fibres.
 */
export function scrapField(art: Uint8ClampedArray, w: number, h: number, seed: number): ScrapField {
  const t = new Float32Array(w * h);
  // Distance to the nearest transparent pixel (or the canvas edge), two-pass chamfer.
  const big = w + h;
  for (let i = 0; i < w * h; i++) t[i] = art[i * 4 + 3] < 96 ? 0 : big;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (t[i] === 0) continue;
      let v = Math.min(x + 1, y + 1);
      if (x > 0) v = Math.min(v, t[i - 1] + 1);
      if (y > 0) v = Math.min(v, t[i - w] + 1);
      if (x > 0 && y > 0) v = Math.min(v, t[i - w - 1] + 1.414);
      if (x < w - 1 && y > 0) v = Math.min(v, t[i - w + 1] + 1.414);
      t[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (t[i] === 0) continue;
      let v = Math.min(t[i], w - x, h - y);
      if (x < w - 1) v = Math.min(v, t[i + 1] + 1);
      if (y < h - 1) v = Math.min(v, t[i + w] + 1);
      if (x < w - 1 && y < h - 1) v = Math.min(v, t[i + w + 1] + 1.414);
      if (x > 0 && y < h - 1) v = Math.min(v, t[i + w - 1] + 1.414);
      t[i] = v;
    }
  }
  let peak = 0;
  for (let i = 0; i < t.length; i++) if (t[i] > peak) peak = t[i];
  const k1 = 5 / w;
  const k2 = 13 / w;
  let max = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const n = valueNoise(x * k1, y * k1, seed) * 0.65 + valueNoise(x * k2, y * k2, seed + 5) * 0.35;
      const v = t[i] / Math.max(1, peak) + (n - 0.5) * 0.55;
      t[i] = v;
      if (v > max) max = v;
    }
  }
  return { w, h, t, max };
}

/** Bands behind and ahead of the burning line, field units. */
const CHAR = 0.14;
const LINE = 0.07;
const SCORCH = 0.2;
/** The burn stops short of the core: the dark curl that is left. */
const STOP = 0.72;

/** Where the line is at progress p: it catches, then runs, then slows to its stop. */
export function scrapFront(p: number, field: ScrapField): number {
  const e = clamp(p, 0, 1);
  const eased = Math.pow(e, 1.25);
  return -0.1 + (field.max * STOP + 0.1) * eased;
}

/**
 * Writes the scrap's look into `out` (w*h*4 RGBA) from `art`: eaten behind the
 * char band, a glowing orange line, browned paper ahead of it. `heat` dims the
 * line as it goes out, `dark` takes what is left to char. Returns the glowing
 * line's centre (px) and how much of it there is.
 */
export function renderScrap(
  out: Uint8ClampedArray,
  art: Uint8ClampedArray,
  field: ScrapField,
  front: number,
  heat: number,
  dark: number,
  time: number
): { x: number; y: number; amount: number } {
  const { t, w } = field;
  let gx = 0;
  let gy = 0;
  let gn = 0;
  for (let i = 0; i < t.length; i++) {
    const o = i * 4;
    const a = art[o + 3];
    const d = t[i] - front;
    if (a === 0 || d < -CHAR) {
      out[o + 3] = 0;
      continue;
    }
    let r: number;
    let g: number;
    let b: number;
    let alpha = a;
    if (d < 0) {
      // Char: brown-black, thinning to nothing at its back edge.
      const c = (d + CHAR) / CHAR;
      r = 30;
      g = 20;
      b = 15;
      alpha = a * Math.min(1, c * 1.6);
    } else if (d < LINE) {
      // The line: yellow in the middle, orange-red at its edges, flickering.
      const m = Math.max(0, 1 - Math.abs(d / LINE - 0.45) * 1.8);
      const f = 0.8 + 0.2 * Math.sin(t[i] * 90 + time * 21);
      const hot = m * f * heat;
      r = lerp(40, 255, Math.min(1, heat * 1.4));
      g = lerp(22, 95 + 140 * hot, heat);
      b = lerp(15, 25 + 90 * hot * hot, heat);
      if (heat > 0.05) {
        gx += i % w;
        gy += (i / w) | 0;
        gn += heat;
      }
    } else {
      // Scorch: browning and darkening ahead of the line.
      const s = Math.pow(Math.max(0, 1 - (d - LINE) / SCORCH), 1.5);
      const br = 1 - 0.6 * s;
      r = art[o] * br + 70 * s * 0.5;
      g = art[o + 1] * br + 38 * s * 0.4;
      b = art[o + 2] * br * (1 - 0.35 * s);
    }
    if (dark > 0) {
      const k = dark * dark * (3 - 2 * dark);
      r = lerp(r, 24, k);
      g = lerp(g, 17, k);
      b = lerp(b, 13, k);
    }
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = alpha;
  }
  return gn > 0 ? { x: gx / gn, y: gy / gn, amount: gn } : { x: 0, y: 0, amount: 0 };
}
