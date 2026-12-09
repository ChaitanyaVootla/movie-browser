/**
 * Tumbleweed motion: a light, high-drag ball that the wind rolls along a
 * ground line, hopping on bumps, bouncing (and squashing) when it lands.
 *
 * Units: screen px and seconds. Every body has its own scale (its radius `r`
 * stands for ~0.3 m), so a far, small tumbleweed moves slower on screen and
 * falls slower, as it would at that distance. The wind is in m/s.
 *
 * Pure: the caller passes the random source, and reads the events a step
 * returns (landings, hops) to spawn dust and loose bits.
 */

/** The tumbleweed's real radius, in metres, that `r` px stands for. */
const RADIUS_M = 0.45;
const G = 9.8;
/** Rolling: the ball runs at this share of the wind speed. */
const ROLL_SHARE = 0.82;
/** How fast the ball's speed follows the wind (1/s): grounded, airborne. */
const GROUND_FOLLOW = 1.3;
const AIR_FOLLOW = 2.2;
/** Vertical air drag (1/s): tumbleweeds float a little on the way down. */
const AIR_DRAG_V = 0.7;
/** Squash spring: frequency (Hz) and damping ratio. */
const SQUASH_HZ = 6;
const SQUASH_ZETA = 0.32;

export interface Body {
  x: number;
  /** Height of the ball's bottom above its ground line (px, up is positive). */
  h: number;
  vx: number;
  vh: number;
  r: number;
  /** The ground line, screen y (px). */
  ground: number;
  /** Depth layer: 0 near, 1 mid, 2 far. */
  layer: number;
  /** Roll angle (rad, positive = clockwise on screen) and its rate. */
  theta: number;
  omega: number;
  /** Wobble of the roll axis, so it never reads as a flat wheel. */
  yaw: number;
  yawRate: number;
  pitchPhase: number;
  /** Squash (negative = flattened) and its rate. */
  squash: number;
  squashV: number;
  grounded: boolean;
  /** Seconds until it may hop again. */
  hopWait: number;
  /** Seconds until a swipe may push it again. */
  pushWait: number;
  /** Which model it draws (index into the model set). */
  model: number;
  /** Alive time, for the fade in. */
  age: number;
  /** 0..1, fades it out when it leaves. */
  fade: number;
}

export interface StepEvents {
  /** Impact speed of a landing this step, px/s (0 = none). */
  landed: number;
  hopped: boolean;
}

export function pxPerMetre(b: Pick<Body, "r">): number {
  return b.r / RADIUS_M;
}
export function gravity(b: Pick<Body, "r">): number {
  return G * pxPerMetre(b);
}

export function createBody(init: {
  x: number;
  r: number;
  ground: number;
  layer: number;
  model: number;
  vx: number;
  rand: () => number;
}): Body {
  const { rand } = init;
  return {
    x: init.x,
    h: 0,
    vx: init.vx,
    vh: 0,
    r: init.r,
    ground: init.ground,
    layer: init.layer,
    theta: rand() * Math.PI * 2,
    omega: init.vx / init.r,
    yaw: rand() * Math.PI * 2,
    yawRate: (rand() - 0.5) * 0.9,
    pitchPhase: rand() * Math.PI * 2,
    squash: 0,
    squashV: 0,
    grounded: true,
    hopWait: 0.2 + rand() * 0.4,
    pushWait: 0,
    model: init.model,
    age: 0,
    fade: 1,
  };
}

/**
 * One step. `wind` in m/s (signed), `slope` an extra along-ground acceleration
 * as a share of gravity (phone tilt), `lift` 0..1 extra upward push in strong
 * wind.
 */
export function stepBody(b: Body, wind: number, slope: number, dt: number, rand: () => number): StepEvents {
  const ev: StepEvents = { landed: 0, hopped: false };
  const ppm = pxPerMetre(b);
  const g = G * ppm;
  const windPx = wind * ppm;
  b.age += dt;
  b.hopWait = Math.max(0, b.hopWait - dt);
  b.pushWait = Math.max(0, b.pushWait - dt);

  if (b.grounded) {
    b.vx += (windPx * ROLL_SHARE - b.vx) * Math.min(1, GROUND_FOLLOW * dt) + slope * g * dt;
    // Rolling without slipping: the spin follows the ground speed.
    b.omega += (b.vx / b.r - b.omega) * Math.min(1, 12 * dt);
    // Bumps in the scrub: small hops, more often the faster it rolls and the
    // harder the wind blows.
    const speedM = Math.abs(b.vx) / ppm;
    const rate = 0.35 + speedM * 0.32 + Math.max(0, Math.abs(wind) - 3) * 0.25;
    if (b.hopWait <= 0 && speedM > 0.4 && rand() < rate * dt) {
      const gust = Math.min(1.5, Math.max(0, Math.abs(wind) - 2.5) * 0.3);
      const hopH = b.r * (0.12 + rand() * rand() * 0.9) * (1 + gust);
      b.vh = Math.sqrt(2 * g * hopH);
      b.grounded = false;
      b.hopWait = 0.25 + rand() * 0.5;
      ev.hopped = true;
    }
  } else {
    b.vx += (windPx - b.vx) * Math.min(1, AIR_FOLLOW * dt);
    const lift = Math.min(0.45, Math.max(0, Math.abs(wind) - 4) * 0.09);
    b.vh += (-g * (1 - lift) - b.vh * AIR_DRAG_V) * dt;
    b.h += b.vh * dt;
    // In the air the spin only decays a little.
    b.omega *= 1 - Math.min(1, 0.25 * dt);
    if (b.h <= 0) {
      b.h = 0;
      const impact = -b.vh;
      ev.landed = impact;
      // Squash: the harder the landing, the flatter.
      b.squashV -= Math.min(1.4, impact / (ppm * 5.5)) * 7;
      if (impact > Math.sqrt(2 * g * b.r * 0.06)) {
        b.vh = impact * (0.34 + rand() * 0.16);
        b.vx *= 0.9;
        // Ground contact grabs the spin toward rolling.
        b.omega += (b.vx / b.r - b.omega) * 0.5;
      } else {
        b.vh = 0;
        b.grounded = true;
      }
    }
  }

  b.x += b.vx * dt;
  b.theta += b.omega * dt;
  b.yaw += b.yawRate * dt;
  b.pitchPhase += dt * (0.6 + Math.abs(b.omega) * 0.05);

  // Squash spring.
  const w = 2 * Math.PI * SQUASH_HZ;
  b.squashV += (-w * w * b.squash - 2 * SQUASH_ZETA * w * b.squashV) * dt;
  b.squash += b.squashV * dt;
  if (b.squash < -0.3) {
    b.squash = -0.3;
    b.squashV = Math.max(0, b.squashV);
  } else if (b.squash > 0.22) {
    b.squash = 0.22;
    b.squashV = Math.min(0, b.squashV);
  }
  return ev;
}

/**
 * A kick (click or tap on it): up into the air, away from where it was hit,
 * spinning hard. `maxRise` caps the height (px) so it stays in the band.
 */
export function kickBody(b: Body, fromX: number, maxRise: number, rand: () => number): void {
  const g = gravity(b);
  const away = b.x >= fromX ? 1 : -1;
  const rise = Math.min(maxRise, b.r * (3.4 + rand() * 1.4));
  b.vh = Math.max(b.vh, 0) + Math.sqrt(2 * g * Math.max(b.r, rise));
  b.vx += away * b.r * (3 + rand() * 2.5);
  b.omega += away * (9 + rand() * 6);
  b.yawRate = (rand() - 0.5) * 3;
  b.squashV -= 6;
  b.grounded = false;
  b.h = Math.max(b.h, 0.5);
}

/**
 * A swipe passing near it: `vx` is the pointer's speed (px/s), `falloff` 0..1
 * how close it passed. Pushes it along and bumps it off the ground.
 */
export function pushBody(b: Body, vx: number, falloff: number, rand: () => number): void {
  if (b.pushWait > 0) return;
  const g = gravity(b);
  const cap = b.r * 16;
  b.vx += Math.max(-cap, Math.min(cap, vx * 0.32)) * falloff;
  if (b.grounded || b.h < b.r * 0.3) {
    b.vh = Math.max(b.vh, Math.sqrt(2 * g * b.r * (0.35 + falloff * (0.6 + rand() * 0.6))));
    b.grounded = false;
  }
  b.omega += (vx > 0 ? 1 : -1) * 4 * falloff;
  b.pushWait = 0.3;
}

/** The wind: a base breeze plus gusts that arrive in waves. */
export interface Wind {
  dir: 1 | -1;
  strength: number;
  /** Seconds to the next gust, and the gust in progress. */
  nextGust: number;
  gustT: number;
  gustAmp: number;
  gustLen: number;
  /** Extra wind from swipes (signed m/s) and from scrolling (m/s, along dir). */
  push: number;
  scroll: number;
  /** Clock for the slow swell. */
  t: number;
}

const BASE_WIND = 1.25;
/** Above this (m/s) the wind visibly blows dust along the ground. */
export const STRONG_WIND = 3;

export function createWind(dir: 1 | -1, strength: number, rand: () => number): Wind {
  return { dir, strength, nextGust: 0.6 + rand() * 1.5, gustT: -1, gustAmp: 0, gustLen: 0, push: 0, scroll: 0, t: 0 };
}

/** Gust envelope: quick rise, short hold, slow decay. 0..1. */
export function gustEnvelope(t: number, len: number): number {
  if (t < 0 || t > len) return 0;
  const attack = 0.35;
  const decay = len * 0.55;
  if (t < attack) return t / attack;
  if (t < len - decay) return 1;
  const u = (t - (len - decay)) / decay;
  return 1 - u * u * (3 - 2 * u);
}

/** Advances the wind; returns its speed in m/s (signed: + = left to right). */
export function stepWind(w: Wind, dt: number, rand: () => number): number {
  w.t += dt;
  if (w.gustT >= 0) {
    w.gustT += dt;
    if (w.gustT > w.gustLen) w.gustT = -1;
  } else {
    w.nextGust -= dt;
    if (w.nextGust <= 0) {
      w.gustT = 0;
      w.gustAmp = 1 + rand() * 2.2;
      w.gustLen = 1.8 + rand() * 1.6;
      w.nextGust = 1.5 + rand() * 4;
    }
  }
  w.push *= Math.exp(-dt / 0.9);
  w.scroll *= Math.exp(-dt / 1.1);
  if (Math.abs(w.push) < 0.01) w.push = 0;
  if (w.scroll < 0.01) w.scroll = 0;
  // A slow swell: between gusts the breeze can drop to a lull and the ball rocks to a stop.
  const swell = 0.55 * Math.sin(w.t * 0.55) + 0.25 * Math.sin(w.t * 1.7 + 1.3);
  const gust = w.gustT >= 0 ? w.gustAmp * gustEnvelope(w.gustT, w.gustLen) : 0;
  return w.dir * (BASE_WIND * w.strength + swell + gust + w.scroll) + w.push;
}

/** A swipe's push on the wind: blends toward the swipe's direction and speed. */
export function swipeWind(w: Wind, pointerVx: number): void {
  const mag = Math.min(5, Math.max(0, (Math.abs(pointerVx) - 350) / 300));
  if (mag <= 0) return;
  const target = Math.sign(pointerVx) * mag;
  // A swipe against the wind must be able to turn it: push carries base wind too.
  const turn = Math.sign(target) !== w.dir ? BASE_WIND * w.strength * Math.min(1, mag / 3) : 0;
  const want = target + Math.sign(target) * turn;
  if (Math.abs(want) > Math.abs(w.push) || Math.sign(want) !== Math.sign(w.push)) {
    w.push += (want - w.push) * 0.35;
  }
}

/** Scrolling: the wind picks up with the scroll speed (px per event). */
export function scrollWind(w: Wind, deltaPx: number): void {
  w.scroll = Math.min(7, w.scroll + Math.abs(deltaPx) * 0.035);
}
