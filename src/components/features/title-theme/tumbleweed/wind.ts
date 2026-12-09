/**
 * The desert wind as a field along the ground: a light breeze with a slow
 * swell, plus gust FRONTS that travel across the screen. A front reaches each
 * point in turn, so a gust is seen to arrive (its dust front rolls in) before
 * the tumbleweed it reaches speeds up and bounces.
 *
 * Units: m/s for wind speed (signed, + = left to right), screen px and
 * seconds for positions and the fronts' travel. Pure: the caller passes the
 * random source.
 */

export interface Front {
  /** Seconds since it left `x0`. */
  t: number;
  /** Signed extra wind at its peak (m/s). */
  amp: number;
  /** How long it blows at any one point (s). */
  len: number;
  /** Where it starts, and its travel speed (signed px/s). */
  x0: number;
  speed: number;
}

export interface Wind {
  dir: 1 | -1;
  strength: number;
  fronts: Front[];
  /** Seconds to the next natural gust. */
  nextGust: number;
  /** Extra wind from swipes (signed m/s) and from scrolling (m/s, along dir). */
  push: number;
  scroll: number;
  /** Clock for the slow swell. */
  t: number;
  /** Set from the layout: the fronts' speed (px/s), where they start upwind, and the width they cross. */
  frontSpeed: number;
  upwindX: number;
  span: number;
}

export const BASE_WIND = 1.25;
/** Above this (m/s) the wind visibly blows dust along the ground. */
export const STRONG_WIND = 3;
const MAX_FRONTS = 5;
/** Attack of a gust at one point (s): the dust front's thickness is speed x this. */
const ATTACK = 0.35;
/** Behind its start a front fades over this many px (a swipe's gust does not blow upwind). */
const TAIL_PX = 90;

export function createWind(dir: 1 | -1, strength: number, rand: () => number): Wind {
  return {
    dir,
    strength,
    fronts: [],
    nextGust: 1.2 + rand() * 1.2,
    push: 0,
    scroll: 0,
    t: 0,
    frontSpeed: 450,
    upwindX: 0,
    span: 1000,
  };
}

/** Gust envelope at one point: quick rise, short hold, slow decay. 0..1. */
export function gustEnvelope(t: number, len: number): number {
  if (t < 0 || t > len) return 0;
  const decay = len * 0.55;
  if (t < ATTACK) return t / ATTACK;
  if (t < len - decay) return 1;
  const u = (t - (len - decay)) / decay;
  return 1 - u * u * (3 - 2 * u);
}

/** How hard front `f` blows at x right now, 0..1. */
export function frontEnvelope(f: Front, x: number): number {
  const along = (x - f.x0) * Math.sign(f.speed);
  if (along < -TAIL_PX) return 0;
  const tail = along < 0 ? 1 + along / TAIL_PX : 1;
  return tail * gustEnvelope(f.t - along / Math.abs(f.speed), f.len);
}

/** The leading edge of a front (screen x). */
export function frontLead(f: Front): number {
  return f.x0 + f.speed * f.t;
}

/** Wind speed at screen x (m/s, signed). */
export function windAt(w: Wind, x: number): number {
  const swell = 0.55 * Math.sin(w.t * 0.55) + 0.25 * Math.sin(w.t * 1.7 + 1.3 + x * 0.002);
  let v = w.dir * (BASE_WIND * w.strength + swell + w.scroll) + w.push;
  for (const f of w.fronts) v += f.amp * frontEnvelope(f, x);
  return v;
}

/** Starts a gust front at x0, travelling `sign`, peaking at `amp` m/s more wind that way. */
export function addFront(w: Wind, x0: number, sign: number, amp: number, len: number): Front | null {
  if (w.fronts.length >= MAX_FRONTS) w.fronts.shift();
  const s = sign < 0 ? -1 : 1;
  const f: Front = { t: 0, amp: s * Math.abs(amp), len, x0, speed: s * w.frontSpeed };
  w.fronts.push(f);
  return f;
}

/**
 * Advances the wind. `natural`: new gusts keep coming in waves from upwind
 * (only while a tumbleweed is out, so an empty hero goes quiet and the frame
 * loop can stop). Returns the fronts started this step.
 */
export function stepWind(w: Wind, dt: number, rand: () => number, natural: boolean): Front | null {
  w.t += dt;
  let started: Front | null = null;
  for (const f of w.fronts) f.t += dt;
  // A front is done once its tail has passed the far side.
  w.fronts = w.fronts.filter((f) => f.t < (w.span + TAIL_PX) / Math.abs(f.speed) + f.len);
  if (natural) {
    w.nextGust -= dt;
    if (w.nextGust <= 0) {
      started = addFront(w, w.upwindX, w.dir, 1 + rand() * 2.4, 1.8 + rand() * 1.6);
      w.nextGust = 2 + rand() * 4;
    }
  }
  w.push *= Math.exp(-dt / 0.9);
  w.scroll *= Math.exp(-dt / 1.1);
  if (Math.abs(w.push) < 0.01) w.push = 0;
  if (w.scroll < 0.01) w.scroll = 0;
  return started;
}

/** A swipe's push on the whole wind: blends toward the swipe's direction and speed. */
export function swipeWind(w: Wind, pointerVx: number): void {
  const mag = Math.min(5, Math.max(0, (Math.abs(pointerVx) - 350) / 300));
  if (mag <= 0) return;
  const target = Math.sign(pointerVx) * mag;
  // A swipe against the wind must be able to turn it: push carries base wind too.
  const turn = Math.sign(target) !== w.dir ? BASE_WIND * w.strength * Math.min(1, mag / 3) : 0;
  const want = (target + Math.sign(target) * turn) * 0.5;
  if (Math.abs(want) > Math.abs(w.push) || Math.sign(want) !== Math.sign(w.push)) {
    w.push += (want - w.push) * 0.35;
  }
}

/** Scrolling: the wind picks up with the scroll speed (px per event). */
export function scrollWind(w: Wind, deltaPx: number): void {
  w.scroll = Math.min(7, w.scroll + Math.abs(deltaPx) * 0.035);
}
