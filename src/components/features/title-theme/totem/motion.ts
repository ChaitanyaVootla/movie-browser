/**
 * How Cobb's top moves. Pure and deterministic (seeded): the run loop feeds it
 * time, the pointer and the scroll, and reads back the axis, the spin and where
 * the point touches the roof.
 *
 * The model is the small-angle heavy symmetric top. Its tilt (a vector on the
 * ground: x right, y away from the camera, as a complex number) is the sum of
 * two circular modes, which is exactly how a real top moves:
 * - the SLOW mode, precession: the axis circles at `W_SLOW` (period 1.1 s in a
 *   wobble). Its size is the wobble: a choreographed envelope (steady, build,
 *   peak, recover) plus whatever the visitor's nudges added;
 * - the FAST mode, nutation: little loops at `W_FAST`, set off by a nudge or a
 *   lurch and damped in about half a second.
 * A push changes only the tilt's VELOCITY, so it is split between the two modes
 * so that the tilt itself does not jump: the axis first leans away from the
 * push and then swings round sideways (the gyroscope), drawing a cycloid.
 *
 * It never falls: the tilt is softly capped at `MAX_TILT`, and the envelope
 * always comes back down.
 */

export interface Complex {
  re: number;
  im: number;
}

export type Phase = "steady" | "build" | "peak" | "recover";

/** Precession during a wobble: one turn in 1.1 s (the art direction). */
export const W_SLOW = (2 * Math.PI) / 1.1;
/** Precession while (nearly) upright: a fast-spinning top precesses slowly. */
const W_SLOW_CALM = (2 * Math.PI) / 1.9;
/** Nutation: small fast loops, ~4.5 Hz. */
export const W_FAST = 28;
/** The tilt of a "still" top: a hair of life, 0.5 degrees. */
export const STEADY_TILT = 0.0087;
/** A normal wobble's peak, 14 degrees. */
export const WOBBLE_TILT = (14 * Math.PI) / 180;
/** The deep wobble's peak at depth 1, 22 degrees (the stem nearly down). */
export const DEEP_TILT = (22 * Math.PI) / 180;
/** Where scrolling the hero away takes it, 31 degrees: further than any wobble. */
export const SCROLL_TILT = (31 * Math.PI) / 180;
/** Never past this (36 degrees), whatever adds up. */
export const MAX_TILT = (36 * Math.PI) / 180;

/** How far a nudge or a scrape can skate it, in top heights (it must not reach the logo). */
const MAX_SKATE = 0.35;

/** Visual spin rates (rev/s of the streak): steady, slowed in a wobble, after a flick. */
const SPIN_STEADY = 1.6;
const SPIN_WOBBLE = 0.85;
const SPIN_FLICK = 2.6;

export interface TopMotion {
  t: number;
  phase: Phase;
  phaseT: number;
  phaseDur: number;
  /** Wobbles since the last deep one. */
  sinceDeep: number;
  /** The deep one comes after this many normal ones (3 or 4: "every third or fourth"). */
  deepAfter: number;
  deep: boolean;
  /** This cycle's peak tilt, rad. */
  peak: number;
  /** The choreographed precession size, rad, and its value when the phase began. */
  env: number;
  envFrom: number;
  /** Precession angle of the slow mode. */
  prec: number;
  /** Slow-mode amplitude added by nudges (rotates with the precession, decays). */
  extra: Complex;
  /** Nutation amplitude. */
  fast: Complex;
  /** Output: the tilt vector, rad (re = right, im = away from the camera). */
  tilt: Complex;
  /** Output: the spin angle (rad) and its visual rate (rad/s). */
  spin: number;
  spinRate: number;
  /** 0..1, decays: the extra spin of a flick. */
  boost: number;
  /** Skate offset of the point on the roof, in top heights (re = right, im = away). */
  base: Complex;
  baseV: Complex;
  /** Output: base + the tip's small roll circle. */
  contact: Complex;
  /** Scroll input 0..1 and the tilt it asks for (smoothed). */
  scroll: number;
  scrollTilt: number;
  /** 0..1 how deep into the peak's lurch (for a hesitation in the precession). */
  lurch: number;
  /** Phases of the slow noise a real top has in its precession (uneven point, uneven floor). */
  noise: [number, number, number, number, number, number];
  pace: number;
  depth: number;
}

export type Rng = () => number;

/** mulberry32: small, seedable. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
const mag = (c: Complex) => Math.hypot(c.re, c.im);
function rotate(c: Complex, angle: number, scale = 1): void {
  const cs = Math.cos(angle) * scale;
  const sn = Math.sin(angle) * scale;
  const re = c.re * cs - c.im * sn;
  c.im = c.re * sn + c.im * cs;
  c.re = re;
}
/** Geometric (log-space) interpolation: growth that looks like an instability. */
const logLerp = (a: number, b: number, s: number) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * s);

/** Smooth noise in -1..1 from three incommensurate sines (seeded phases from `top.noise`). */
function wobbleNoise(top: TopMotion, at: 0 | 3): number {
  const t = top.t;
  const p = top.noise;
  return (Math.sin(t * 1.37 + p[at]) + Math.sin(t * 2.71 + p[at + 1]) * 0.6 + Math.sin(t * 0.53 + p[at + 2]) * 0.8) / 2.4;
}

function steadyDuration(rng: Rng, pace: number): number {
  return (6 + 4 * rng()) / pace;
}

export function createTop(rng: Rng, opts: { pace?: number; depth?: number; firstSteady?: number } = {}): TopMotion {
  const pace = opts.pace ?? 1;
  return {
    t: 0,
    phase: "steady",
    phaseT: 0,
    phaseDur: opts.firstSteady ?? (2.5 + 2.5 * rng()) / pace,
    sinceDeep: 0,
    deepAfter: 2 + Math.round(rng()),
    deep: false,
    peak: WOBBLE_TILT,
    env: STEADY_TILT,
    envFrom: STEADY_TILT,
    prec: rng() * Math.PI * 2,
    extra: { re: 0, im: 0 },
    fast: { re: 0, im: 0 },
    tilt: { re: STEADY_TILT, im: 0 },
    spin: 0,
    spinRate: SPIN_STEADY * Math.PI * 2,
    boost: 0,
    base: { re: 0, im: 0 },
    baseV: { re: 0, im: 0 },
    contact: { re: 0, im: 0 },
    scroll: 0,
    scrollTilt: 0,
    lurch: 0,
    pace,
    depth: opts.depth ?? 1,
    noise: [rng(), rng(), rng(), rng(), rng(), rng()].map((r) => r * Math.PI * 2) as TopMotion["noise"],
  };
}

function enter(top: TopMotion, phase: Phase, rng: Rng): void {
  top.phase = phase;
  top.phaseT = 0;
  top.envFrom = Math.max(STEADY_TILT, top.env);
  if (phase === "steady") {
    top.phaseDur = steadyDuration(rng, top.pace);
  } else if (phase === "build") {
    top.deep = top.depth > 0.05 && top.sinceDeep >= top.deepAfter;
    top.peak = top.deep ? WOBBLE_TILT + (DEEP_TILT - WOBBLE_TILT) * top.depth : WOBBLE_TILT * (0.92 + 0.12 * rng());
    top.phaseDur = top.deep ? 3.0 : 2.4;
  } else if (phase === "peak") {
    // One full turn of precession at the top of a normal wobble; nearly two in a deep one.
    top.phaseDur = top.deep ? 2.0 : 1.15;
    // The tilt stops growing: the change of rate kicks a little nutation.
    addFast(top, 0.1 * top.env, top.prec + Math.PI / 2);
  } else {
    top.phaseDur = 1.5;
    if (top.deep) {
      top.sinceDeep = 0;
      top.deepAfter = 2 + Math.round(rng());
    } else {
      top.sinceDeep++;
    }
  }
}

function addFast(top: TopMotion, size: number, angle: number): void {
  top.fast.re += Math.cos(angle) * size;
  top.fast.im += Math.sin(angle) * size;
}

/** The choreographed precession size for the current phase. */
function envelope(top: TopMotion): number {
  const x = clamp01(top.phaseT / top.phaseDur);
  switch (top.phase) {
    case "steady":
      return STEADY_TILT;
    case "build":
      return logLerp(top.envFrom, top.peak, smooth(x));
    case "peak": {
      if (!top.deep) return top.peak * (1 + 0.05 * Math.sin(Math.PI * x));
      // The deep one: it keeps going past the peak, hangs there (the lurch), then holds.
      const lurch = Math.exp(-(((x - 0.42) / 0.16) ** 2));
      return top.peak * (1 + 0.03 * smooth(x / 0.4) + 0.035 * lurch);
    }
    case "recover":
      return logLerp(top.envFrom, STEADY_TILT, smooth(x));
  }
}

/** Smooth max: the larger of the wobble and the scroll's tilt, without a corner. */
function smoothMax(a: number, b: number): number {
  return Math.pow(a ** 4 + b ** 4, 0.25);
}

/** Soft cap at MAX_TILT: linear below 75% of it, then easing into it. */
export function capTilt(m: number): number {
  const k = MAX_TILT * 0.75;
  if (m <= k) return m;
  return k + (MAX_TILT - k) * Math.tanh((m - k) / (MAX_TILT - k));
}

export function stepTop(top: TopMotion, dt: number, rng: Rng): void {
  const d = Math.min(0.05, Math.max(0, dt));
  top.t += d;
  top.phaseT += d;
  if (top.phaseT >= top.phaseDur) {
    const next: Record<Phase, Phase> = { steady: "build", build: "peak", peak: "recover", recover: "steady" };
    enter(top, next[top.phase], rng);
  }

  // Envelope: tracks the choreography, with a short lag so a flick's settle is smooth.
  const target = envelope(top);
  const tau = top.boost > 0.5 && top.phase === "steady" ? 0.22 : 0.08;
  top.env += (target - top.env) * (1 - Math.exp(-d / tau));

  // The deep wobble's lurch: the precession hesitates, the point scrapes.
  const x = top.phaseT / top.phaseDur;
  const wasLurch = top.lurch;
  top.lurch = top.phase === "peak" && top.deep ? Math.exp(-(((x - 0.42) / 0.12) ** 2)) : 0;
  if (wasLurch < 0.5 && top.lurch >= 0.5) {
    addFast(top, 0.1 * top.peak, top.prec);
    const a = top.prec + 0.3;
    top.baseV.re += Math.cos(a) * 0.22;
    top.baseV.im += Math.sin(a) * 0.22;
  }

  // Scroll: as the hero leaves, the wobble grows and grows.
  const scrollTarget = SCROLL_TILT * smooth((top.scroll - 0.04) / 0.92);
  top.scrollTilt += (scrollTarget - top.scrollTilt) * (1 - Math.exp(-d / 0.3));
  // A real top is never perfectly regular: its precession breathes a little.
  const n1 = wobbleNoise(top, 0);
  const n2 = wobbleNoise(top, 3);
  const size = smoothMax(top.env, top.scrollTilt) * (1 + 0.07 * n2);

  // Precession rate: slow while upright, 1.1 s a turn in a wobble, faster as it dies (scroll).
  const wobbling = smooth((size - 0.03) / 0.15);
  const wSlow =
    (1 + 0.1 * n1) *
    (W_SLOW_CALM + (W_SLOW - W_SLOW_CALM) * wobbling) * (1 - 0.4 * top.lurch) * (1 + 0.35 * smooth(top.scroll / 0.9));
  top.prec += wSlow * d;
  rotate(top.extra, wSlow * d, Math.exp(-d / (top.phase === "steady" ? 1.2 : 0.8)));
  rotate(top.fast, W_FAST * d, Math.exp(-d / 0.5));

  // A little rattle rides on any real wobble (the point chattering on concrete).
  // A hair of vibration even when steady: the highlight never sits perfectly still.
  const rattle = 0.05 * size + 0.0035;
  const ra = W_FAST * 1.07 * top.t;
  const re = size * Math.cos(top.prec) + top.extra.re + top.fast.re + rattle * Math.cos(ra);
  const im = size * Math.sin(top.prec) + top.extra.im + top.fast.im + rattle * Math.sin(ra);
  const m = Math.hypot(re, im);
  const capped = capTilt(m);
  const k = m > 1e-9 ? capped / m : 1;
  top.tilt.re = re * k;
  top.tilt.im = im * k;

  // Spin: slows in a wobble (the top is dying), races after a flick, slows as it is scrolled away.
  top.boost *= Math.exp(-d / 3.2);
  const rev =
    SPIN_STEADY +
    (SPIN_WOBBLE - SPIN_STEADY) * wobbling +
    (SPIN_FLICK - SPIN_STEADY) * top.boost -
    0.45 * smooth(top.scroll / 0.9);
  top.spinRate = Math.max(0.4, rev) * Math.PI * 2;
  top.spin = (top.spin + top.spinRate * d) % (Math.PI * 2);

  // Skate: friction, and a weak spring back to its spot on the roof.
  const fr = Math.exp(-d / 0.32);
  top.baseV.re = (top.baseV.re - top.base.re * 1.6 * d) * fr;
  top.baseV.im = (top.baseV.im - top.base.im * 1.6 * d) * fr;
  top.base.re += top.baseV.re * d;
  top.base.im += top.baseV.im * d;
  const bm = mag(top.base);
  if (bm > MAX_SKATE) {
    top.base.re *= MAX_SKATE / bm;
    top.base.im *= MAX_SKATE / bm;
  }
  // A tilted top rolls on its rounded point: the contact runs a small circle opposite the lean.
  top.contact.re = top.base.re - top.tilt.re * 0.16;
  top.contact.im = top.base.im - top.tilt.im * 0.16;
}

/**
 * A push from the pointer: `dir` is the push direction on the ground (unit,
 * re = right, im = away), `strength` 0..1. Changes the tilt's velocity only.
 */
export function nudge(top: TopMotion, dir: Complex, strength: number): void {
  const s = clamp01(strength);
  if (s <= 0) return;
  const n = mag(dir) || 1;
  const ux = dir.re / n;
  const uy = dir.im / n;
  const dv = 4.0 * s; // rad/s
  // Δz' = dv·u  =>  Δfast = -i·dv·u / (W_FAST - W_SLOW), Δextra = -Δfast.
  const g = dv / (W_FAST - W_SLOW);
  const fre = uy * g;
  const fim = -ux * g;
  top.fast.re += fre;
  top.fast.im += fim;
  top.extra.re -= fre;
  top.extra.im -= fim;
  const em = mag(top.extra);
  if (em > 0.3) {
    top.extra.re *= 0.3 / em;
    top.extra.im *= 0.3 / em;
  }
  top.baseV.re += ux * 0.85 * s;
  top.baseV.im += uy * 0.85 * s;
}

/** A flick: it spins up hard, stands perfectly upright and stays steady longer. */
export function flick(top: TopMotion, rng: Rng): void {
  top.boost = 1;
  top.extra.re *= 0.15;
  top.extra.im *= 0.15;
  // The spin-up rights it at once; a short buzz of nutation as it does.
  const a = rng() * Math.PI * 2;
  top.fast.re = Math.cos(a) * 0.02;
  top.fast.im = Math.sin(a) * 0.02;
  if (top.phase === "recover" && top.deep) top.sinceDeep = 0;
  top.envFrom = Math.max(STEADY_TILT, top.env);
  top.phase = "steady";
  top.phaseT = 0;
  top.phaseDur = steadyDuration(rng, top.pace) + 4;
}

/** The axis as a unit vector in the world (x right, y away from the camera, z up). */
export function axisOf(tilt: Complex): [number, number, number] {
  const th = mag(tilt);
  if (th < 1e-9) return [0, 0, 1];
  const s = Math.sin(th) / th;
  return [tilt.re * s, tilt.im * s, Math.cos(th)];
}

/** Tilt in degrees (debug and tests). */
export function tiltDeg(top: TopMotion): number {
  return (mag(top.tilt) * 180) / Math.PI;
}
