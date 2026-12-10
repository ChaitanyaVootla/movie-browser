/**
 * The compass needle: a pivoted needle in liquid is a damped oscillator. Ours
 * is a little under-damped, so a change of heading overshoots and settles in a
 * few smaller swings (about 3 s), and then it rests.
 *
 * Two springs: the AIM is a critically damped follower of the goal (so a new
 * heading is "drawn to" with an eased start, never a step), and the needle is
 * the under-damped spring that hunts round the aim. Pure; angles in radians,
 * in the dial's plane (0 = toward the box's right, +pi/2 = toward the viewer,
 * -pi/2 = away = "north", straight up on the screen).
 */

export const TAU = Math.PI * 2;
/** Straight up on the screen: north on the chart under the box. */
export const NORTH = -Math.PI / 2;
/** The needle never settles within this of north while it wanders on its own. */
export const NORTH_KEEP_OUT = 0.5;

export function wrap(a: number): number {
  let x = (a + Math.PI) % TAU;
  if (x < 0) x += TAU;
  return x - Math.PI;
}

export interface NeedleTraits {
  /** Damping ratio of the needle (0.2 = about three visible swings). */
  zeta: number;
  /** Natural period of a swing, seconds. */
  period: number;
}

export interface Needle {
  /** The needle's angle and angular velocity. */
  a: number;
  v: number;
  /** Where the spring pulls (follows the goal smoothly). */
  aim: number;
  aimV: number;
  /** The heading asked for. */
  goal: number;
  /** Time constant of the aim's follow, seconds (short when following a hand, longer when wandering). */
  follow: number;
  /** Extra damping while it holds on a control ("steadies"), 0..1. */
  steady: number;
  /** True once everything has settled: the loop may stop. */
  still: boolean;
}

export function createNeedle(angle: number): Needle {
  return { a: angle, v: 0, aim: angle, aimV: 0, goal: angle, follow: 0.35, steady: 0, still: true };
}

/** Ask for a heading. `follow` is how quickly the aim moves to it (seconds). */
export function setGoal(n: Needle, goal: number, follow: number): void {
  const g = n.aim + wrap(goal - n.aim);
  if (Math.abs(g - n.goal) < 1e-6 && Math.abs(follow - n.follow) < 1e-6) return;
  n.goal = g;
  n.follow = follow;
  n.still = false;
}

/** A knock (the box heeling, the lid reopening): angular velocity added, rad/s. */
export function kick(n: Needle, dv: number): void {
  n.v += dv;
  n.still = false;
}

const SETTLE_ANGLE = 0.005; // ~0.3 degrees
const SETTLE_SPEED = 0.03;
/** Dry friction at the pin (rad/s^2): kills the last, invisible wiggles so it truly comes to rest. */
const PIN_FRICTION = 0.9;
/** The band in which dry friction can hold the needle still. */
const STICK_ANGLE = 0.026;

/** Advances the needle by dt seconds (sub-stepped; stable for dt up to 0.1). */
export function stepNeedle(n: Needle, dt: number, traits: NeedleTraits): void {
  if (n.still) return;
  const omega = TAU / Math.max(0.2, traits.period);
  const zeta = Math.min(1.2, traits.zeta + n.steady * 0.38);
  const wa = 2 / Math.max(0.05, n.follow); // critically damped follower
  let left = Math.min(0.1, Math.max(0, dt));
  while (left > 1e-6) {
    const h = Math.min(1 / 240, left);
    left -= h;
    // The aim: critically damped toward the goal (eased start, eased stop).
    const ea = n.aim - n.goal;
    n.aimV += (-wa * wa * ea - 2 * wa * n.aimV) * h;
    n.aim += n.aimV * h;
    // The needle: under-damped toward the aim.
    const e = wrap(n.a - n.aim);
    n.v += (-omega * omega * e - 2 * zeta * omega * n.v) * h;
    // The pin's dry friction: opposes motion, never reverses it.
    const fr = PIN_FRICTION * h;
    n.v = Math.abs(n.v) <= fr ? 0 : n.v - Math.sign(n.v) * fr;
    n.a += n.v * h;
  }
  // Keep the numbers small without changing the heading.
  if (Math.abs(n.a) > 4 * Math.PI) {
    const k = Math.round(n.a / TAU) * TAU;
    n.a -= k;
    n.aim -= k;
    n.goal -= k;
  }
  const e = wrap(n.a - n.aim);
  const aimDone = Math.abs(n.aim - n.goal) < SETTLE_ANGLE && Math.abs(n.aimV) < SETTLE_SPEED;
  if (aimDone && Math.abs(n.v) < SETTLE_SPEED && Math.abs(e) < STICK_ANGLE) {
    // At rest. Within the pin's friction band it simply stays where it stopped (under 1.5 degrees off).
    if (Math.abs(e) < SETTLE_ANGLE) n.a = n.goal;
    n.aim = n.goal;
    n.v = n.aimV = 0;
    n.still = true;
  }
}

/** Plane angle of a screen direction, for a dial seen at `cosTilt` (orthographic). */
export function planeAngle(dx: number, dy: number, cosTilt: number): number {
  return Math.atan2(dy / Math.max(0.2, cosTilt), dx);
}

/** Screen direction (unit-free) of a plane angle. */
export function screenDir(a: number, cosTilt: number): { x: number; y: number } {
  return { x: Math.cos(a), y: Math.sin(a) * cosTilt };
}

/** Moves a heading out of the keep-out round north (the compass that does not point north). */
export function awayFromNorth(a: number): number {
  const d = wrap(a - NORTH);
  if (Math.abs(d) >= NORTH_KEEP_OUT) return wrap(a);
  return wrap(NORTH + (d >= 0 ? NORTH_KEEP_OUT : -NORTH_KEEP_OUT));
}

export type Rng = () => number;

/** mulberry32: small, seeded, good enough for motion. */
export function createRng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The next heading while it wanders on its own: a turn of 40 to 140 degrees
 * either way, or (about one time in three) back toward what it wants (the ship
 * in the picture). Never north.
 */
export function nextHeading(current: number, rng: Rng, want: number | null): number {
  if (want !== null && rng() < 0.36 && Math.abs(wrap(want - current)) > 0.5) {
    return awayFromNorth(want + (rng() - 0.5) * 0.12);
  }
  const turn = (0.7 + rng() * 1.75) * (rng() < 0.5 ? -1 : 1);
  return awayFromNorth(current + turn);
}

/** Rest between wanderings, ms (2 to 4 s, irregular). */
export function restMs(rng: Rng): number {
  return 2000 + rng() * 2000;
}
