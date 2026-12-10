/**
 * How the Goblet's flame behaves: slow breath, idle lean, the draught of a
 * moving pointer, reaching up toward a pointer held above it, the choosing
 * (blue to red and back, with a swell and one thrown scrap) and the scroll.
 *
 * Everything moves through soft springs and smoothsteps: no snaps. Periods are
 * drawn from a seeded rng, so no loop can be spotted and tests can replay it.
 * Pure: time and input come in as arguments.
 */

export type Rng = () => number;

/** Mulberry32: small, fast, seeded. */
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The choosing's timeline, seconds after the click. */
export const CHOOSE = {
  /** Blue to red. */
  redIn: 0.4,
  /** The scrap leaves the fire. */
  throwAt: 0.55,
  /** Red holds until here, then goes back to blue over `blueOver`. */
  holdUntil: 1.5,
  blueOver: 1.0,
} as const;

export interface FlameState {
  rng: Rng;
  time: number;
  /** Height in resting heights (1 = 16% of the hero). */
  height: number;
  heightV: number;
  breathTarget: number;
  nextBreath: number;
  /** A calm stretch: low and steady. */
  calmUntil: number;
  nextCalm: number;
  /** Lean, radians (+ = tips to the right), and its spring velocity. */
  lean: number;
  leanV: number;
  idleLean: number;
  nextIdleLean: number;
  /** 0..1 how restless the fire is (noise speed and tongue size). */
  agit: number;
  /** 0..1 reaching up toward a pointer held above. */
  reach: number;
  /** Seconds of the last choosing (-Infinity = never). */
  chooseAt: number;
  thrown: boolean;
  /** Smoothed scroll progress 0..1. */
  scroll: number;
}

export interface FlameInput {
  /** Horizontal air at the flame from the pointer, px/s (+ = toward the right). */
  draught: number;
  /** 0..1: a pointer held close above the flame. */
  reachNear: number;
  /** 0..1: how far the hero has scrolled away. */
  scroll: number;
  /** Scroll speed, px/s (+ = scrolling down). */
  scrollV: number;
}

export interface FlamePose {
  /** Height in resting heights. */
  height: number;
  /** Width multiplier at the base. */
  width: number;
  lean: number;
  agit: number;
  /** 0 blue .. 1 red. */
  red: number;
  /** 0..1 brightness of the light it casts. */
  light: number;
}

export function createFlame(seed: number): FlameState {
  const rng = mulberry32(seed);
  return {
    rng,
    time: 0,
    height: 1,
    heightV: 0,
    breathTarget: 1,
    nextBreath: lerp(1.5, 3, rng()),
    calmUntil: 0,
    nextCalm: lerp(9, 16, rng()),
    lean: 0,
    leanV: 0,
    idleLean: 0,
    nextIdleLean: lerp(2, 4, rng()),
    agit: 0.6,
    reach: 0,
    chooseAt: -Infinity,
    thrown: false,
    scroll: 0,
  };
}

/** 0..1 red at `tau` seconds into a choosing: 0.4 s in, holds, 1 s back. */
export function redAt(tau: number): number {
  if (!Number.isFinite(tau) || tau < 0) return 0;
  return smoothstep(0, CHOOSE.redIn, tau) * (1 - smoothstep(CHOOSE.holdUntil, CHOOSE.holdUntil + CHOOSE.blueOver, tau));
}

/** 0..1 swell at `tau` seconds into a choosing. */
export function swellAt(tau: number): number {
  if (!Number.isFinite(tau) || tau < 0) return 0;
  return smoothstep(0, 0.5, tau) * (1 - smoothstep(0.9, 2.2, tau));
}

/** Can it choose now (at most once every `cooldown` s)? */
export function canChoose(s: FlameState, cooldown: number): boolean {
  return s.time - s.chooseAt >= cooldown;
}

export function choose(s: FlameState, cooldown: number): boolean {
  if (!canChoose(s, cooldown)) return false;
  s.chooseAt = s.time;
  s.thrown = false;
  return true;
}

/** Is it mid-choosing (draw at full rate)? */
export function isChoosing(s: FlameState): boolean {
  return s.time - s.chooseAt < CHOOSE.holdUntil + CHOOSE.blueOver + 0.2;
}

/** A critically-ish damped spring step toward `target`. */
function spring(x: number, v: number, target: number, omega: number, zeta: number, dt: number): [number, number] {
  const a = omega * omega * (target - x) - 2 * zeta * omega * v;
  const nv = v + a * dt;
  return [x + nv * dt, nv];
}

/**
 * Advances the flame by `dt` seconds. Returns true on the frame the choosing
 * throws its scrap (the caller launches it).
 */
export function stepFlame(s: FlameState, dt: number, input: FlameInput): boolean {
  const { rng } = s;
  s.time += dt;
  const t = s.time;

  // Calm stretches: every 10-20 s it burns low and steady for 4-7 s.
  if (t >= s.nextCalm) {
    s.calmUntil = t + lerp(4, 7, rng());
    s.nextCalm = s.calmUntil + lerp(10, 20, rng());
  }
  const calm = t < s.calmUntil;

  // Breath: a new height every 1.6-4 s, between 14/16 and 18/16 (low in a calm).
  if (t >= s.nextBreath) {
    s.breathTarget = calm ? lerp(0.86, 0.93, rng()) : lerp(0.875, 1.125, rng());
    s.nextBreath = t + lerp(1.6, 4, rng());
  }
  if (t >= s.nextIdleLean) {
    s.idleLean = calm ? lerp(-0.03, 0.03, rng()) : lerp(-0.09, 0.09, rng());
    s.nextIdleLean = t + lerp(1.8, 4.5, rng());
  }

  const tau = t - s.chooseAt;
  const swell = swellAt(tau);
  s.reach += (clamp(input.reachNear, 0, 1) - s.reach) * (1 - Math.exp(-dt / 0.45));
  s.scroll += (clamp(input.scroll, 0, 1) - s.scroll) * (1 - Math.exp(-dt / 0.25));

  const heightTarget = s.breathTarget * (1 + 0.32 * s.reach) * (1 + 0.34 * swell) * (1 - 0.5 * s.scroll);
  [s.height, s.heightV] = spring(s.height, s.heightV, heightTarget, 2.2, 0.95, dt);

  // The pointer's draught tips it (up to ~27 degrees); scrolling bends it back
  // (to the left) and a fast scroll pushes it a little more. The spring is a
  // touch under-damped: it overshoots and recovers, like a real flame.
  const air = clamp(input.draught / 700, -1, 1) * 0.48;
  const scrollLean = -0.32 * s.scroll - clamp(input.scrollV / 2500, -0.2, 0.2);
  const leanTarget = clamp(s.idleLean + air + scrollLean, -0.6, 0.6);
  [s.lean, s.leanV] = spring(s.lean, s.leanV, leanTarget, 3.4, 0.62, dt);

  const agitTarget = clamp((calm ? 0.3 : 0.6) + Math.abs(air) * 0.6 + swell * 0.5 + s.reach * 0.15, 0, 1);
  s.agit += (agitTarget - s.agit) * (1 - Math.exp(-dt / 0.8));

  if (!s.thrown && tau >= CHOOSE.throwAt && Number.isFinite(tau)) {
    s.thrown = true;
    return true;
  }
  return false;
}

export function flamePose(s: FlameState): FlamePose {
  const tau = s.time - s.chooseAt;
  const red = redAt(tau);
  const swell = swellAt(tau);
  return {
    height: s.height,
    width: (1 - 0.18 * s.reach) * (1 + 0.15 * swell),
    lean: s.lean,
    agit: s.agit,
    red,
    light: clamp(0.78 + 0.22 * (s.height - 0.9) * 2 + 0.25 * swell, 0.6, 1.2) * (1 - 0.45 * s.scroll),
  };
}

/** The composed still for reduced motion and governor level 3. */
export function stillPose(): FlamePose {
  return { height: 1.02, width: 1, lean: 0.05, agit: 0.45, red: 0, light: 0.95 };
}

/**
 * The pointer as air at the flame: its velocity carries the air along, and a
 * moving pointer also pushes the flame away from itself. Fades with distance
 * over about two flame heights.
 */
export function draughtAt(
  pointer: { x: number; y: number; vx: number; vy: number } | null,
  flameX: number,
  flameY: number,
  flameH: number
): number {
  if (!pointer) return 0;
  const dx = flameX - pointer.x;
  const dy = flameY - pointer.y;
  const d = Math.hypot(dx, dy);
  const fall = Math.exp(-((d / (2.2 * flameH)) ** 2));
  const speed = Math.hypot(pointer.vx, pointer.vy);
  const away = Math.sign(dx || 1) * Math.min(speed, 900) * 0.45;
  return (pointer.vx + away) * fall;
}

/** 0..1: a pointer held close above the flame's tip (and not racing past). */
export function reachAt(
  pointer: { x: number; y: number; vx: number; vy: number } | null,
  flameX: number,
  tipY: number,
  flameH: number
): number {
  if (!pointer) return 0;
  const dx = Math.abs(pointer.x - flameX) / (0.7 * flameH);
  const above = (tipY - pointer.y) / flameH; // > 0 above the tip
  if (above < -0.25 || above > 1.4 || dx > 1) return 0;
  const slow = 1 - smoothstep(250, 700, Math.hypot(pointer.vx, pointer.vy));
  return (1 - smoothstep(0.4, 1, dx)) * (1 - smoothstep(0.7, 1.4, above)) * slow;
}
