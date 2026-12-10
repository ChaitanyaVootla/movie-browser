/**
 * How the Time-Turner moves. Pure and deterministic (seconds, radians, hero
 * CSS px), so it is unit-tested without a browser.
 *
 * It hangs on its chain and turns, like a two-ring gimbal:
 * - the outer ring turns about the vertical (one turn in 14 s), the inner ring
 *   about the horizontal inside it (one turn in 9 s), and the hourglass tips
 *   with the inner ring while its sand stays level under gravity and runs
 *   through the neck whenever one bulb is above the other;
 * - the pendant swings a few degrees on its chain (two slow, unrelated periods);
 * - every 15 to 25 s, when nobody is playing with it, each ring eases to a stop
 *   face-on, they hold for 2 s, then ease back up to speed.
 *
 * Nothing ever jumps: ring speeds go through a critically damped filter, the
 * stops are planned decelerations that end on the face-on angle with zero
 * speed and zero acceleration, and scroll moves the rings through a spring.
 *
 * Time is the control:
 * - a pointer near it eases the rings up to ~3x speed and back over a second;
 * - a click or tap is one "turn": the inner ring spins three times backwards
 *   in 1.5 s and everything runs backwards meanwhile (the sand climbs, the
 *   swing reverses, the outer ring turns back);
 * - scrolling down winds both rings forward with the page; scrolling up winds
 *   them back and the sand flows up.
 */

import { stepSand } from "./hourglass";
import { applyT, mul, rx, ry, rz, type Mat3, type Vec3 } from "./math3";

/** Seconds per turn at rest. */
export const OUTER_PERIOD = 14;
export const INNER_PERIOD = 9;
/** A stop lasts this long once both rings are in the rest pose. */
export const REST_S = 2.5;
/** Seconds of turning between the end of one rest and looking for the next (a fresh random pick each time); rest to rest is then ~9 to 12 s. */
export const REST_EVERY: readonly [number, number] = [3, 5];
/** The page opens in the rest pose and holds it this long before the first turn (so a still taken ~3 s after load shows it). */
export const OPEN_HOLD = 2.5;
/**
 * The rest pose: the outer ring face-on, the inner ring turned this far (15 degrees)
 * from it about the horizontal, so the hourglass stands upright and the two rings
 * read as two.
 */
export const REST_OPEN = 15 * (Math.PI / 180);
/** The warm bloom of a turn lasts this long (s). */
export const BLOOM_S = 0.6;
/** The "turn" (click / tap). */
export const TURN_S = 1.5;
export const TURN_SPINS = 3;
/** The pointer can speed the rings up to (1 + BOOST_MAX) x. */
export const BOOST_MAX = 2.2;
/** Scroll: radians of ring turn per px of page scroll. */
export const SCROLL_OUTER = (Math.PI * 2) / 520;
export const SCROLL_INNER = (Math.PI * 2) / 340;
/** Swing amplitudes (radians). */
const SWING_ROLL = [1.7 * (Math.PI / 180), 0.75 * (Math.PI / 180)] as const;
const SWING_PITCH = 1.5 * (Math.PI / 180);

/** Speed filter and scroll spring stiffness (rad/s). */
const SPEED_W = 3.2;
const BOOST_W = 3.4;
const SCROLL_W = 8;

export interface TurnerScene {
  /** Hero size, CSS px. */
  width: number;
  height: number;
  /** Where the pendant's centre hangs, CSS px. */
  homeX: number;
  homeY: number;
  /** Outer ring diameter, CSS px. */
  diameter: number;
  /** The chain's top (the swing's pivot), CSS px; above the hero's top edge. */
  pivotY: number;
}

export interface TurnerPointer {
  x: number;
  y: number;
}

export interface TurnerInputs {
  pointer: TurnerPointer | null;
  /** Page scroll, px. */
  scrollY: number;
}

interface Decel {
  start: number;
  v0: number;
  T: number;
  t: number;
}

interface Axis {
  angle: number;
  vel: number;
  acc: number;
  /** Settle: the face-on angle it is heading for, and the deceleration once begun. */
  target: number | null;
  decel: Decel | null;
  done: boolean;
}

export type TurnerMode = "cruise" | "settle" | "rest";

export interface TurnerState {
  time: number;
  mode: TurnerMode;
  outer: Axis;
  inner: Axis;
  /** The cruise speeds (rad/s) for this title's `speed`. */
  baseOuter: number;
  baseInner: number;
  nextRestAt: number;
  restUntil: number;
  rand: () => number;
  /** Pointer boost (0..BOOST_MAX) and its rate. */
  boost: number;
  boostVel: number;
  /** Pointer proximity (0..1), from the last step. */
  near: number;
  /** The click "turn": its start, or null. */
  turnAt: number | null;
  /** The inner ring's spin from the turn so far (radians). */
  turnSpin: number;
  /** Scroll offsets of both rings (springs), their rates, and the scroll at start. */
  scrollOuter: number;
  scrollOuterVel: number;
  scrollInner: number;
  scrollInnerVel: number;
  scroll0: number | null;
  /** The swing's own clock (runs with time's direction). */
  swingT: number;
  /** Time's direction and rate (1 = forward). */
  timeRate: number;
  /** Share of the sand in the glass's +y bulb, and the flow through the neck. */
  frac: number;
  flow: number;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Quintic ease (zero speed and acceleration at both ends). */
export const smoother = (s: number) => {
  const t = Math.min(1, Math.max(0, s));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

function axis(angle: number, vel: number): Axis {
  return { angle, vel, acc: 0, target: null, decel: null, done: false };
}

export function createTurner(opts: { speed: number; sand: number; seed: number }): TurnerState {
  const baseOuter = ((Math.PI * 2) / OUTER_PERIOD) * opts.speed;
  const baseInner = ((Math.PI * 2) / INNER_PERIOD) * opts.speed;
  // Opens in the rest pose (outer face-on, hourglass upright, the inner ring 15 degrees
  // off), held a moment, then eases into its turn.
  const outer = axis(0, 0);
  const inner = axis(REST_OPEN, 0);
  outer.done = true;
  inner.done = true;
  return {
    time: 0,
    mode: "rest",
    outer,
    inner,
    baseOuter,
    baseInner,
    nextRestAt: Infinity,
    restUntil: OPEN_HOLD,
    rand: rngFrom(opts.seed),
    boost: 0,
    boostVel: 0,
    near: 0,
    turnAt: null,
    turnSpin: 0,
    scrollOuter: 0,
    scrollOuterVel: 0,
    scrollInner: 0,
    scrollInnerVel: 0,
    scroll0: null,
    swingT: 0,
    timeRate: 1,
    frac: opts.sand,
    flow: 0,
  };
}

function rngFrom(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How near the pointer is (1 on the pendant, 0 beyond ~2.6 diameters). */
export function proximity(scene: TurnerScene, p: TurnerPointer | null): number {
  if (!p) return 0;
  const d = Math.hypot(p.x - scene.homeX, p.y - scene.homeY);
  return 1 - smoothstep(scene.diameter * 0.55, scene.diameter * 2.6, d);
}

/** Time's rate from the turn alone: 1, easing to -1 through the turn, back to 1. */
export function turnRate(turnAt: number | null, time: number): number {
  if (turnAt === null) return 1;
  const s = (time - turnAt) / TURN_S;
  if (s < 0 || s > 1) return 1;
  const bump = smoothstep(0, 0.22, s) * (1 - smoothstep(0.78, 1, s));
  return 1 - 2 * bump;
}

export function startTurn(state: TurnerState): boolean {
  if (state.turnAt !== null && state.time - state.turnAt < TURN_S + 0.4) return false;
  state.turnAt = state.time;
  state.turnSpin = 0;
  abortSettle(state);
  return true;
}

/** Ends a stop early (someone is playing with it): speeds carry on from where they are. */
function abortSettle(state: TurnerState): void {
  if (state.mode === "cruise") return;
  state.mode = "cruise";
  for (const a of [state.outer, state.inner]) {
    a.target = null;
    a.decel = null;
    a.done = false;
  }
  state.nextRestAt = state.time + 6 + state.rand() * 6;
}

function stepSpeed(a: Axis, target: number, dt: number): void {
  a.acc += (SPEED_W * SPEED_W * (target - a.vel) - 2 * SPEED_W * a.acc) * dt;
  a.vel += a.acc * dt;
  a.angle += a.vel * dt;
}

/**
 * A stop that ends on a face-on angle with zero speed and zero acceleration, starting
 * from the current speed with zero acceleration: a quintic in s = t / T,
 * p(s) = V s + x s^3 + y s^4 + z s^5 with V = v0 T and the distance D. For D between
 * ~0.4 V and V the speed only falls (or swells a little first), never reverses.
 */
export function quinticStop(D: number, V: number): { x: number; y: number; z: number } {
  return { x: 10 * D - 6 * V, y: 8 * V - 15 * D, z: 6 * D - 3 * V };
}

/** Range of D / (v0 T) a stop may use (smooth, monotonic). */
const STOP_RATIO: readonly [number, number] = [0.42, 0.95];

/**
 * The rest angle (k pi + offset) ahead of a ring that a stop of length T can end on;
 * with `parity`, only an even (0) or odd (1) k.
 */
export function stopTarget(angle: number, vel: number, T: number, offset = 0, parity: 0 | 1 | null = null): number | null {
  const V = vel * T;
  if (Math.abs(V) < 1e-4) return null;
  const dir = vel > 0 ? 1 : -1;
  const a = angle - offset;
  let k = dir > 0 ? Math.ceil(a / Math.PI + 1e-9) : Math.floor(a / Math.PI - 1e-9);
  for (let n = 0; n < 5; n++, k += dir) {
    const ratio = (k * Math.PI - a) / V;
    if (ratio > STOP_RATIO[1]) return null;
    if (ratio >= STOP_RATIO[0] && (parity === null || ((k % 2) + 2) % 2 === parity)) return k * Math.PI + offset;
  }
  return null;
}

/**
 * Both rings' stops, with ONE duration so they come to rest together: the first
 * duration in 2.2..3.8 s for which each ring has a face-on angle it can ease into.
 * Null: none right now (asked again next frame; a fit comes within a few seconds).
 */
export function restPair(
  outer: { angle: number; vel: number },
  inner: { angle: number; vel: number },
  /** Prefer resting with the glass's +y bulb on top (0) or underneath (1). */
  prefer: 0 | 1 | null = null,
): { T: number; outer: number; inner: number } | null {
  for (const parity of prefer === null ? [null] : [prefer, null]) {
    for (let T = 2.2; T <= 3.8 + 1e-9; T += 0.1) {
      const o = stopTarget(outer.angle, outer.vel, T);
      const i = stopTarget(inner.angle, inner.vel, T, REST_OPEN, parity);
      if (o !== null && i !== null) return { T, outer: o, inner: i };
    }
  }
  return null;
}

function planStop(a: Axis, target: number, T: number): void {
  a.target = target;
  a.decel = { start: a.angle, v0: a.vel, T, t: 0 };
}

/** One step of a planned stop (quintic: no jump in angle, speed or acceleration). */
function stepSettle(a: Axis, dt: number): void {
  const d = a.decel;
  if (a.done || !d || a.target === null) {
    a.vel = 0;
    a.acc = 0;
    return;
  }
  d.t = Math.min(d.T, d.t + dt);
  const s = d.t / d.T;
  const V = d.v0 * d.T;
  const D = a.target - d.start;
  const { x, y, z } = quinticStop(D, V);
  a.angle = d.start + V * s + x * s ** 3 + y * s ** 4 + z * s ** 5;
  a.vel = (V + 3 * x * s * s + 4 * y * s ** 3 + 5 * z * s ** 4) / d.T;
  a.acc = (6 * x * s + 12 * y * s * s + 20 * z * s ** 3) / (d.T * d.T);
  if (s >= 1) {
    a.angle = a.target;
    a.vel = 0;
    a.acc = 0;
    a.done = true;
  }
}

/** The pendant's swing (roll about the view axis, pitch toward the viewer), radians. */
export function swing(swingT: number): { roll: number; pitch: number } {
  const tau = Math.PI * 2;
  return {
    roll: SWING_ROLL[0] * Math.sin((tau * swingT) / 6.3 + 0.4) + SWING_ROLL[1] * Math.sin((tau * swingT) / 9.7 + 2.1),
    pitch: SWING_PITCH * Math.sin((tau * swingT) / 7.9 + 1.3),
  };
}

export interface TurnerPose {
  /** Ring angles, radians (outer about the vertical, inner about the horizontal). */
  outer: number;
  inner: number;
  roll: number;
  pitch: number;
  /** World up in the glass's own frame. */
  up: Vec3;
  frac: number;
  flow: number;
  /** The warm light it gives off (0..1) and the turn's ripple (0..1, or -1 for none). */
  glow: number;
  ripple: number;
  timeRate: number;
}

/**
 * The outer ring lingers a little face-on and passes edge-on a little quicker, like a
 * pendant whose weight settles it toward you (a smooth, monotonic warp: face-on angles
 * are unchanged, speed there is 0.4x, edge-on 1.6x, one turn still takes 14 s). A ring
 * turning about an axis in its own plane is seen exactly edge-on twice a turn from any
 * viewpoint; this keeps that moment short.
 */
export function lingerFaceOn(a: number): number {
  return a - LINGER * 0.5 * Math.sin(2 * a);
}
/** 0.6: 0.4x speed face-on, 1.6x edge-on (monotonic while < 1). */
export const LINGER = 0.6;

/** The glass's frame (rotation only), without the camera. */
export function glassFrame(outer: number, inner: number, roll: number, pitch: number): Mat3 {
  return mul(mul(mul(rz(roll), rx(pitch)), ry(outer)), rx(inner));
}

export function turnerPose(state: TurnerState): TurnerPose {
  const outer = lingerFaceOn(state.outer.angle + state.scrollOuter);
  const inner = state.inner.angle + state.scrollInner + state.turnSpin;
  const { roll, pitch } = swing(state.swingT);
  const up = applyT(glassFrame(outer, inner, roll, pitch), [0, 1, 0]);
  const turnS = state.turnAt === null ? -1 : (state.time - state.turnAt) / TURN_S;
  const turning = turnS >= 0 && turnS <= 1;
  const turnEnv = turning ? Math.sin(Math.PI * turnS) : 0;
  return {
    outer,
    inner,
    roll,
    pitch,
    up,
    frac: state.frac,
    flow: state.flow,
    glow: Math.min(1, 0.28 + 0.22 * (state.boost / BOOST_MAX) + 0.75 * turnEnv),
    ripple: turnS >= 0 && turnS * TURN_S < BLOOM_S ? (turnS * TURN_S) / BLOOM_S : -1,
    timeRate: state.timeRate,
  };
}

/** True while anything is moving faster than the idle turn (the loop runs at 60 fps then). */
export function isLively(state: TurnerState): boolean {
  return (
    state.near > 0.01 ||
    state.boost > 0.03 ||
    state.turnAt !== null ||
    Math.abs(state.scrollInnerVel) > 0.02 ||
    Math.abs(state.scrollOuterVel) > 0.02
  );
}

export function stepTurner(state: TurnerState, dt: number, scene: TurnerScene, input: TurnerInputs): void {
  state.time += dt;
  const t = state.time;

  // The turn ends (its spin was folded away on the frame it finished).
  if (state.turnAt !== null && t - state.turnAt > TURN_S + 0.4 && state.turnSpin === 0) state.turnAt = null;

  // Pointer: the rings speed up as it nears, easing up and back down.
  state.near = proximity(scene, input.pointer);
  const boostTarget = BOOST_MAX * state.near;
  state.boostVel += (BOOST_W * BOOST_W * (boostTarget - state.boost) - 2 * BOOST_W * state.boostVel) * dt;
  state.boost = Math.max(0, state.boost + state.boostVel * dt);

  // Scroll: both rings wind with the page through a spring.
  if (state.scroll0 === null) state.scroll0 = input.scrollY;
  const sy = input.scrollY - state.scroll0;
  state.scrollOuterVel += (SCROLL_W * SCROLL_W * (sy * SCROLL_OUTER - state.scrollOuter) - 2 * SCROLL_W * state.scrollOuterVel) * dt;
  state.scrollOuter += state.scrollOuterVel * dt;
  state.scrollInnerVel += (SCROLL_W * SCROLL_W * (sy * SCROLL_INNER - state.scrollInner) - 2 * SCROLL_W * state.scrollInnerVel) * dt;
  state.scrollInner += state.scrollInnerVel * dt;

  // The turn: three backward spins of the inner ring on a quintic ease.
  const rate = turnRate(state.turnAt, t);
  if (state.turnAt !== null) {
    const s = Math.min(1, (t - state.turnAt) / TURN_S);
    if (s < 1) state.turnSpin = -TURN_SPINS * Math.PI * 2 * smoother(s);
    else if (state.turnSpin !== 0) {
      // Three whole turns: fold them into the ring's angle (the sum is unchanged).
      state.inner.angle += state.turnSpin;
      state.turnSpin = 0;
    }
  }

  // Time's rate: the turn reverses it; scrolling adds (or, upward, subtracts) to it.
  const scrollRate = Math.max(-4, Math.min(4, state.scrollInnerVel * 0.35));
  state.timeRate = rate + scrollRate;

  // Stops: only when idle.
  const idle =
    state.near < 0.02 && state.boost < 0.05 && state.turnAt === null && Math.abs(state.scrollInnerVel) < 0.15;
  if (!idle) abortSettle(state);
  if (state.mode === "cruise" && idle && t >= state.nextRestAt) {
    // Both rings ease to a stop over the same few seconds, so they rest together.
    // Like turning an hourglass over when it runs low: rest with the fuller bulb on top.
    const pair = restPair(state.outer, state.inner, state.frac >= 0.5 ? 0 : 1);
    if (pair) {
      state.mode = "settle";
      planStop(state.outer, pair.outer, pair.T);
      planStop(state.inner, pair.inner, pair.T);
    }
  }

  const mult = 1 + state.boost;
  if (state.mode === "cruise") {
    stepSpeed(state.outer, state.baseOuter * rate * mult, dt);
    stepSpeed(state.inner, state.baseInner * rate * mult, dt);
  } else if (state.mode === "settle") {
    stepSettle(state.outer, dt);
    stepSettle(state.inner, dt);
    if (state.outer.done && state.inner.done) {
      state.mode = "rest";
      state.restUntil = t + REST_S;
    }
  } else if (t >= state.restUntil) {
    // Ease back up to speed from rest (the speed filter does the easing).
    state.mode = "cruise";
    for (const a of [state.outer, state.inner]) {
      a.target = null;
      a.decel = null;
      a.done = false;
      a.vel = 0;
      a.acc = 0;
    }
    state.nextRestAt = t + REST_EVERY[0] + state.rand() * (REST_EVERY[1] - REST_EVERY[0]);
  }

  // The swing runs with time (backwards in a turn or an upward scroll).
  state.swingT += dt * Math.max(-2, Math.min(2, state.timeRate));

  // The sand falls (or, with time reversed, climbs) through the neck.
  const pose = turnerPose(state);
  const sand = stepSand(state.frac, pose.up[1], state.timeRate, dt);
  state.frac = sand.frac;
  state.flow = sand.flow;
}

/** Swing offset of the pendant's centre from home, CSS px (it hangs from `pivotY`). */
export function swingOffset(scene: TurnerScene, roll: number): { dx: number; dy: number } {
  const L = scene.homeY - scene.pivotY;
  return { dx: L * Math.sin(roll), dy: L * (Math.cos(roll) - 1) };
}
