/**
 * How the One Ring moves. Pure and deterministic (time in seconds, positions
 * in hero CSS px, angles in degrees), so it is unit-tested without a browser.
 *
 * The motion is the likeness: the Ring is heavy and wants to be found.
 * - It hangs almost still on an unseen chain: a slow breath (scale ±1.5% over
 *   5 s), one turn round its own axis in 30 s (the writing travels round),
 *   and a slow twist on the chain that every 20 to 30 s it undoes with one
 *   deliberate quarter turn back to face the viewer.
 * - It comes to you: with a pointer on the hero it leans and drifts toward it
 *   (at most 30 px/s, at most 60 px from home), and the writing wakes as the
 *   pointer nears; taken away, the letters cool over 2 s and it goes home.
 * - Dropped, it falls with weight, lands flat with a dead stop (no bounce),
 *   lies 2.5 s glowing faintly, then lifts back to its place.
 * - Scrolling turns it on its chain.
 */

import type { RingTraits } from "./params";

export type RingMode = "hang" | "fall" | "lie" | "lift";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** What the Ring needs to know about the hero (measured on resize, never per frame). */
export interface RingScene {
  /** Hero width and height, CSS px. */
  width: number;
  height: number;
  /** Where it hangs, CSS px. */
  homeX: number;
  homeY: number;
  /** Outer diameter, CSS px. */
  diameter: number;
  /** Where its centre comes to rest when it lies on the hero's floor. */
  floorY: number;
  /** The title logo, kept clear of. */
  logo: Box | null;
}

export interface RingPointer {
  x: number;
  y: number;
  /** A finger (wakes it and can drop it, but the Ring does not chase it far). */
  touch: boolean;
}

export interface RingInputs {
  /** The pointer over the hero, or null when it is not there. */
  pointer: RingPointer | null;
  /** Page scroll, px. */
  scrollY: number;
}

export interface RingState {
  mode: RingMode;
  /** Seconds since start. */
  time: number;
  modeAt: number;
  /** Centre, CSS px. */
  x: number;
  y: number;
  vy: number;
  /** Drift toward the pointer (hang only), offset from home. */
  ox: number;
  oy: number;
  /** The chain's slow twist and the quarter turns that undo it. */
  twist: number;
  twistDir: 1 | -1;
  cycleEnd: number;
  turn: { from: number; to: number; start: number } | null;
  /** Scroll turn (a damped spring following the scroll). */
  scrollYaw: number;
  scrollYawVel: number;
  /** Lean toward the pointer. */
  leanYaw: number;
  leanPitch: number;
  /** HANG_TILT hanging, -90 lying flat. */
  tilt: number;
  heat: number;
  /** The red landing glow (mood 1), decays after the stop. */
  flash: number;
  /** Seconds of rng-chosen cycle length are drawn from this. */
  seed: number;
}

/** Everything the renderer draws from, for one frame. */
export interface RingPose {
  x: number;
  y: number;
  scale: number;
  /** Turn on the chain (about the vertical), degrees. */
  yaw: number;
  /** Plane tilt: HANG_TILT hanging, -90 lying flat; plus the lean toward the pointer. */
  tilt: number;
  /** Small pendulum roll, degrees. */
  roll: number;
  /** Turn about its own axis, degrees. */
  spin: number;
  heat: number;
  flash: number;
  mode: RingMode;
}

// ---- tuning (from the art direction) -------------------------------------------------
export const BREATH_PERIOD = 5;
export const BREATH_AMOUNT = 0.015;
/** One turn about its own axis. */
export const SPIN_PERIOD = 30;
/** The chain's slow twist, deg/s, and how far it may twist before it turns back. */
export const TWIST_RATE = 1.8;
export const TWIST_MAX = 62;
/** Where a quarter turn leaves it: nearly facing, a touch of three-quarter view. */
export const TWIST_FACING = 16;
export const TURN_SECONDS = 3.2;
export const CYCLE_MIN = 20;
export const CYCLE_MAX = 30;
/** The pull toward the pointer. */
export const DRIFT_SPEED = 30;
export const DRIFT_MAX = 60;
/** The letters cool from full blaze to nothing in this long. */
export const COOL_SECONDS = 2;
export const HEAT_RISE = 0.35;
export const LIE_SECONDS = 2.5;
export const LIFT_SECONDS = 1.8;
/** Scroll turns it this many degrees per px of page scroll. */
export const SCROLL_YAW = 0.22;
export const LEAN_YAW_MAX = 26;
export const LEAN_PITCH_MAX = 10;
/**
 * Hanging, its plane is tipped back so you see into it: the front of the band
 * (where the writing runs) faces you and the inner face shows behind.
 */
export const HANG_TILT = -46;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

/** Deterministic 0..1 from a seed and an index (cycle lengths). */
function hash01(seed: number, i: number): number {
  const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

export function cycleLength(seed: number, i: number): number {
  return CYCLE_MIN + (CYCLE_MAX - CYCLE_MIN) * hash01(seed, i);
}

export function createRing(scene: RingScene, traits: RingTraits, seed = 1): RingState {
  return {
    mode: "hang",
    time: 0,
    modeAt: 0,
    x: scene.homeX,
    y: scene.homeY,
    vy: 0,
    ox: 0,
    oy: 0,
    twist: 22,
    twistDir: 1,
    // The first turn comes sooner, so a visitor sees one.
    cycleEnd: 11,
    turn: null,
    scrollYaw: 0,
    scrollYawVel: 0,
    leanYaw: 0,
    leanPitch: 0,
    tilt: HANG_TILT,
    heat: traits.baseHeat,
    flash: 0,
    seed,
  };
}

/**
 * How hot the writing is asked to be for a pointer `d` px from the Ring: 0
 * beyond the wake distance, 1 at the blaze distance or nearer, smooth between.
 */
export function proximityHeat(d: number, heroWidth: number, traits: RingTraits, touch: boolean): number {
  let wake = traits.wake * heroWidth;
  let blaze = traits.blaze * heroWidth;
  if (touch) {
    // A fingertip is coarse and a phone hero is narrow.
    wake = Math.max(wake, 110);
    blaze = Math.max(blaze, 45);
  }
  return 1 - smoothstep(blaze, wake, d);
}

/** Heat follows its target: it rises quickly, and cools linearly over COOL_SECONDS. */
export function stepHeat(heat: number, target: number, dt: number): number {
  if (target > heat) return heat + (target - heat) * (1 - Math.exp(-dt / HEAT_RISE));
  return Math.max(target, heat - dt / COOL_SECONDS);
}

/** Moves (x, y) toward (tx, ty) at no more than `speed` px/s, easing in the last stretch. */
export function approach(x: number, y: number, tx: number, ty: number, speed: number, dt: number): [number, number] {
  const dx = tx - x;
  const dy = ty - y;
  const d = Math.hypot(dx, dy);
  if (d < 0.05) return [tx, ty];
  const step = Math.min(d, Math.min(speed, d * 1.6) * dt);
  return [x + (dx / d) * step, y + (dy / d) * step];
}

/** Keeps a centre clear of the logo (padded by the Ring's radius): pushed out to the right. */
export function clearOfLogo(x: number, y: number, r: number, logo: Box | null): [number, number] {
  if (!logo) return [x, y];
  const pad = r + 6;
  const inX = x > logo.left - pad && x < logo.left + logo.width + pad;
  const inY = y > logo.top - pad && y < logo.top + logo.height + pad;
  if (!inX || !inY) return [x, y];
  return [logo.left + logo.width + pad, y];
}

/** The drift target for a pointer: toward it, at most DRIFT_MAX from home, never onto the logo. */
export function driftTarget(scene: RingScene, pointer: RingPointer | null): [number, number] {
  if (!pointer) return [0, 0];
  const dx = pointer.x - scene.homeX;
  const dy = pointer.y - scene.homeY;
  const d = Math.hypot(dx, dy);
  if (d < 1e-3) return [0, 0];
  const max = Math.min(DRIFT_MAX, scene.diameter * 1.4);
  const reach = Math.min(max, d * 0.3);
  const [cx, cy] = clearOfLogo(
    scene.homeX + (dx / d) * reach,
    scene.homeY + (dy / d) * reach,
    scene.diameter / 2,
    scene.logo
  );
  return [cx - scene.homeX, cy - scene.homeY];
}

/** Starts a drop. Returns false when it is not hanging (already falling or lying). */
export function drop(s: RingState): boolean {
  if (s.mode !== "hang") return false;
  s.mode = "fall";
  s.modeAt = s.time;
  s.vy = 0;
  return true;
}

/** Gravity for a hero of this height, px/s²: the fall takes about 0.55 s on desktop. */
export function gravity(heroHeight: number): number {
  return 4.6 * heroHeight;
}

export function stepRing(s: RingState, dt: number, scene: RingScene, traits: RingTraits, input: RingInputs): void {
  s.time += dt;
  const t = s.time;
  const pointer = s.mode === "hang" ? input.pointer : null;

  // ---- the chain: slow twist, and a deliberate quarter turn back to face you ----
  if (s.turn) {
    const k = (t - s.turn.start) / TURN_SECONDS;
    if (k >= 1) {
      s.twist = s.turn.to;
      s.turn = null;
    } else {
      s.twist = s.turn.from + (s.turn.to - s.turn.from) * easeInOutCubic(k);
    }
  } else if (s.mode === "hang") {
    if (!pointer) s.twist = clamp(s.twist + s.twistDir * TWIST_RATE * dt, -TWIST_MAX, TWIST_MAX);
    if (t >= s.cycleEnd) {
      s.turn = { from: s.twist, to: -s.twistDir * TWIST_FACING, start: t };
      s.twistDir = s.twistDir === 1 ? -1 : 1;
      s.cycleEnd = t + TURN_SECONDS + cycleLength(s.seed, Math.round(t));
    }
  }

  // ---- scroll turns it, like a ring on a chain (a little overshoot) ----
  const target = input.scrollY * SCROLL_YAW;
  const k = 14;
  const c = 5.2;
  s.scrollYawVel += (k * (target - s.scrollYaw) - c * s.scrollYawVel) * dt;
  s.scrollYaw += s.scrollYawVel * dt;

  // ---- heat ----
  let heatTarget = traits.baseHeat;

  if (s.mode === "hang") {
    const [tx, ty] = driftTarget(scene, pointer);
    [s.ox, s.oy] = approach(s.ox, s.oy, tx, ty, DRIFT_SPEED, dt);
    s.x = scene.homeX + s.ox;
    s.y = scene.homeY + s.oy;
    let leanY = 0;
    let leanP = 0;
    if (pointer) {
      const d = Math.hypot(pointer.x - s.x, pointer.y - s.y);
      heatTarget = Math.max(heatTarget, proximityHeat(d, scene.width, traits, pointer.touch));
      // It turns its face to you: stronger the nearer you are.
      const near = 1 - smoothstep(scene.width * 0.08, scene.width * 0.45, d);
      leanY = clamp((pointer.x - s.x) / (scene.width * 0.2), -1, 1) * LEAN_YAW_MAX * (0.35 + 0.65 * near);
      leanP = clamp((pointer.y - s.y) / (scene.height * 0.35), -1, 1) * LEAN_PITCH_MAX * (0.35 + 0.65 * near);
    }
    const ease = 1 - Math.exp(-dt / 0.7);
    s.leanYaw += (leanY - s.leanYaw) * ease;
    s.leanPitch += (leanP - s.leanPitch) * ease;
    s.tilt += (HANG_TILT - s.tilt) * (1 - Math.exp(-dt / 0.3));
  } else if (s.mode === "fall") {
    s.vy += gravity(scene.height) * dt;
    s.y += s.vy * dt;
    const span = Math.max(1, scene.floorY - (scene.homeY + s.oy));
    const p = clamp((s.y - (scene.homeY + s.oy)) / span, 0, 1);
    // It tips toward flat as it falls; the last few degrees go at the stop.
    s.tilt = HANG_TILT + (-84 - HANG_TILT) * smoothstep(0, 1, p);
    const ease = 1 - Math.exp(-dt / 0.15);
    s.leanYaw += (0 - s.leanYaw) * ease;
    s.leanPitch += (0 - s.leanPitch) * ease;
    if (s.y >= scene.floorY) {
      // One dead stop: no bounce.
      s.y = scene.floorY;
      s.vy = 0;
      s.mode = "lie";
      s.modeAt = t;
      s.flash = traits.landingFlash;
    }
    heatTarget = Math.max(heatTarget, 0.12);
  } else if (s.mode === "lie") {
    s.y = scene.floorY;
    // The tiny settle: the last few degrees slap flat, damped, never past flat.
    s.tilt = -90 + (s.tilt + 90) * Math.exp(-dt / 0.06);
    heatTarget = Math.max(heatTarget, 0.22);
    if (t - s.modeAt >= LIE_SECONDS) {
      s.mode = "lift";
      s.modeAt = t;
    }
  } else {
    const p = clamp((t - s.modeAt) / LIFT_SECONDS, 0, 1);
    const fromY = scene.floorY;
    const toY = scene.homeY + s.oy;
    s.y = fromY + (toY - fromY) * easeInOutCubic(p);
    s.tilt = -90 + (HANG_TILT + 90) * easeInOutSine(clamp(p / 0.8, 0, 1));
    heatTarget = Math.max(heatTarget, 0.22 * (1 - p));
    if (p >= 1) {
      s.mode = "hang";
      s.modeAt = t;
      s.y = toY;
    }
  }

  s.heat = stepHeat(s.heat, heatTarget, dt);
  s.flash = Math.max(0, s.flash - dt / 0.9);
}

/** The pose to draw at the state's current time. */
export function ringPose(s: RingState): RingPose {
  const t = s.time;
  const hanging = s.mode === "hang" ? 1 : 0;
  const breath = 1 + BREATH_AMOUNT * Math.sin((t / BREATH_PERIOD) * Math.PI * 2);
  return {
    x: s.x,
    y: s.y,
    scale: breath,
    yaw: s.twist + s.scrollYaw + s.leanYaw,
    tilt: s.tilt + s.leanPitch,
    roll: hanging * 1.1 * Math.sin((t / 6.3) * Math.PI * 2),
    spin: ((t / SPIN_PERIOD) * 360) % 360,
    heat: s.heat,
    flash: s.flash,
    mode: s.mode,
  };
}

/** True while something is moving fast enough to want 60 fps (otherwise 30 is plenty). */
export function isLively(s: RingState, pointerActive: boolean): boolean {
  return (
    s.mode !== "hang" ||
    pointerActive ||
    s.turn !== null ||
    Math.abs(s.scrollYawVel) > 2 ||
    s.flash > 0
  );
}
