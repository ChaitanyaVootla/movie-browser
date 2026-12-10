/**
 * The colony as pure state: each bat hangs, leaves (a drop off the letter, an
 * arc away), stays away a while, and comes back to its own place (in from
 * below, a swing up, and it hangs there rocking until it is still).
 *
 * Layer px throughout; time in ms (performance.now).
 */

import { clamp, lerp, type Point } from "../kit/geometry";

export interface Bat {
  roost: Point;
  /** 0.85..1.12: its size against the scene's bat length. */
  size: number;
  state: "hang" | "out" | "away" | "back";
  t0: number;
  dur: number;
  /** The flight's curve (cubic Bezier). */
  p: [Point, Point, Point, Point];
  /** How big it gets by the far end of the curve (toward us > 1, into the picture < 1). */
  far: number;
  awayMs: number;
  /** Wingbeat: beats per second and phase. */
  hz: number;
  phase: number;
  /** Hanging: the angle it rocks at (radians) and its speed; `peek` 0..1 is a wing half unfolded in its sleep. */
  sway: number;
  swayV: number;
  /** How it hangs when still: no two hang quite plumb. */
  lean: number;
  peekAt: number;
  /** It may not be startled again before this. */
  calmAt: number;
}

export interface BatFrame {
  x: number;
  y: number;
  /** Radians: how it banks. */
  bank: number;
  scale: number;
  /** 0..7: where the wings are in the beat. */
  frame: number;
  /** 0..1: wings unfolding off the roost, or folding onto it. */
  unfurl: number;
  alpha: number;
}

export const FRAMES = 8;
const PEEK_MS = 2200;

export function createBat(roost: Point, rnd: () => number): Bat {
  const zero = { x: 0, y: 0 };
  return {
    roost,
    size: 0.85 + rnd() * 0.27,
    state: "hang",
    t0: 0,
    dur: 0,
    p: [zero, zero, zero, zero],
    far: 1,
    awayMs: 0,
    hz: 8.5 + rnd() * 2.5,
    phase: rnd(),
    sway: 0,
    swayV: 0,
    lean: (rnd() - 0.5) * 0.16,
    peekAt: -1e9,
    calmAt: 0,
  };
}

/** The middle of a hanging bat's body. */
export function hangPoint(b: Bat, L: number): Point {
  return { x: b.roost.x, y: b.roost.y + L * b.size * 0.55 };
}

/**
 * Sends a bat off. `threat` = what startled it (it leaves up and away from it), or null for
 * the whole colony going (out to the right, into the picture). `delay` staggers a crowd.
 */
export function launch(b: Bat, now: number, L: number, width: number, height: number, threat: Point | null, delay: number, rnd: () => number): void {
  if (b.state !== "hang") return;
  const from = hangPoint(b, L);
  const s = L * b.size;
  let to: Point;
  let side: number;
  if (threat) {
    side = from.x >= threat.x ? 1 : -1;
    to = { x: clamp(from.x + side * width * (0.16 + rnd() * 0.3), -3 * s, width + 3 * s), y: -3 * s };
    b.far = 1.15 + rnd() * 0.3;
    b.awayMs = 1800 + rnd() * 2600;
  } else {
    side = 1;
    to = { x: width + 3 * s, y: height * (0.04 + rnd() * 0.46) };
    b.far = 0.62 + rnd() * 0.5;
    b.awayMs = 1500 + rnd() * 2400;
  }
  b.p = [
    from,
    // It lets go and drops before its wings take it.
    { x: from.x + side * s * (0.4 + rnd()), y: from.y + s * (1.5 + rnd() * 0.8) },
    { x: lerp(from.x, to.x, 0.55) + (rnd() - 0.5) * width * 0.12, y: Math.min(from.y, to.y) + (rnd() - 0.3) * height * 0.25 },
    to,
  ];
  b.state = "out";
  b.t0 = now + delay;
  b.dur = 1500 + rnd() * 700 + Math.hypot(to.x - from.x, to.y - from.y) * 0.55;
  b.sway = 0;
  b.swayV = 0;
}

function bezier(p: readonly [Point, Point, Point, Point], t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * p[0].x + b * p[1].x + c * p[2].x + d * p[3].x, y: a * p[0].y + b * p[1].y + c * p[2].y + d * p[3].y };
}

/** Advances a bat's state at `now`. Returns true while it is in the air (or waiting to be). */
export function stepBat(b: Bat, now: number, L: number, rnd: () => number): boolean {
  if (b.state === "hang") return false;
  if (b.state === "out" && now >= b.t0 + b.dur) {
    b.state = "away";
    b.t0 = now;
  }
  if (b.state === "away" && now >= b.t0 + b.awayMs) {
    // Home: in from where it went, round under its place, and up onto it.
    const home = hangPoint(b, L);
    const s = L * b.size;
    const from = b.p[3];
    const side = from.x >= home.x ? 1 : -1;
    b.p = [
      from,
      { x: lerp(from.x, home.x, 0.45), y: lerp(from.y, home.y, 0.3) + (rnd() - 0.4) * s * 3 },
      { x: home.x + side * s * (1.6 + rnd()), y: home.y + s * (1.7 + rnd() * 0.8) },
      home,
    ];
    b.state = "back";
    b.t0 = now;
    b.dur = 1500 + rnd() * 600 + Math.hypot(from.x - home.x, from.y - home.y) * 0.5;
  }
  if (b.state === "back" && now >= b.t0 + b.dur) {
    b.state = "hang";
    // It grabs on with speed still in it, and rocks.
    b.sway = 0;
    b.swayV = (b.p[2].x > b.roost.x ? -1 : 1) * (2.6 + rnd() * 1.2);
    b.calmAt = now + 1600;
    return false;
  }
  return true;
}

/** Where a flying bat is at `now`; null when it is not to be seen (hanging, waiting to leave, away). */
export function batFrame(b: Bat, now: number): BatFrame | null {
  if (b.state !== "out" && b.state !== "back") return null;
  const raw = (now - b.t0) / b.dur;
  if (raw < 0) return null;
  const k = clamp(raw, 0, 1);
  const out = b.state === "out";
  // Leaving it gathers speed; coming home it spends it.
  const t = out ? k ** 1.55 : 1 - (1 - k) ** 1.7;
  const pos = bezier(b.p, t);
  const ahead = bezier(b.p, Math.min(1, t + 0.02));
  const behind = bezier(b.p, Math.max(0, t - 0.02));
  const dx = ahead.x - behind.x;
  const dy = ahead.y - behind.y;
  const bank = clamp(Math.atan2(dy, Math.abs(dx) + 1e-3) * 0.45, -0.6, 0.6) * (dx >= 0 ? 1 : -1) + clamp(dx * 0.004, -0.35, 0.35);
  const beats = ((now - b.t0) / 1000) * b.hz + b.phase;
  return {
    x: pos.x,
    y: pos.y,
    bank,
    scale: b.size * (out ? lerp(1, b.far, t) : lerp(b.far, 1, t)),
    frame: Math.floor((beats % 1) * FRAMES) % FRAMES,
    unfurl: out ? clamp(raw / 0.1, 0.25, 1) : clamp((1 - raw) / 0.07, 0.25, 1),
    alpha: 1,
  };
}

/** A hanging bat's rocking: a damped pendulum. Returns true while it still moves. */
export function stepSway(b: Bat, dt: number): boolean {
  if (b.state !== "hang") return false;
  if (Math.abs(b.sway) < 0.002 && Math.abs(b.swayV) < 0.01) {
    b.sway = 0;
    b.swayV = 0;
    return false;
  }
  b.swayV += (-38 * b.sway - 2.3 * b.swayV) * dt;
  b.sway += b.swayV * dt;
  return true;
}

/** 0..1: how far a wing is out, for a bat stretching in its sleep since `peekAt`. */
export function peekOf(b: Bat, now: number): number {
  const k = (now - b.peekAt) / PEEK_MS;
  if (k <= 0 || k >= 1) return 0;
  return Math.sin(Math.PI * k) ** 2;
}

/** The hanging bats within `radius` of a point, nearest first. */
export function nearHanging(bats: readonly Bat[], at: Point, L: number, radius: number, now: number): Bat[] {
  return bats
    .filter((b) => b.state === "hang" && now >= b.calmAt)
    .map((b) => ({ b, d: Math.hypot(hangPoint(b, L).x - at.x, hangPoint(b, L).y - at.y) }))
    .filter((e) => e.d <= radius)
    .sort((a, c) => a.d - c.d)
    .map((e) => e.b);
}
