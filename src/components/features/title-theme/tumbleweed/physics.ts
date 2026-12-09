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
/** A rise in the wind (m/s above what it felt) that counts as a gust hitting it. */
const GUST_HIT = 1.1;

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
  /** The wind it felt lately (m/s, smoothed): a sudden rise is a gust hitting it. */
  windSeen: number;
  /** Alive time, for the fade in. */
  age: number;
  /** 0..1, fades it out when it leaves. */
  fade: number;
}

export interface StepEvents {
  /** Impact speed of a landing this step, px/s (0 = none). */
  landed: number;
  hopped: boolean;
  /** A gust front just hit it and threw it up. */
  gustHit: boolean;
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
    windSeen: init.vx / (init.r / RADIUS_M) / ROLL_SHARE,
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
  const ev: StepEvents = { landed: 0, hopped: false, gustHit: false };
  const ppm = pxPerMetre(b);
  const g = G * ppm;
  const windPx = wind * ppm;
  b.age += dt;
  b.hopWait = Math.max(0, b.hopWait - dt);
  b.pushWait = Math.max(0, b.pushWait - dt);

  // A gust front arriving: the wind jumps, and the ball is thrown up off the ground.
  const rise = Math.abs(wind) - Math.abs(b.windSeen);
  b.windSeen += (wind - b.windSeen) * Math.min(1, 3 * dt);
  if (b.grounded && b.hopWait <= 0 && rise > GUST_HIT && Math.sign(wind) === Math.sign(b.windSeen)) {
    const hopH = b.r * Math.min(1.6, 0.45 + (rise - GUST_HIT) * 0.5 + rand() * 0.4);
    b.vh = Math.sqrt(2 * g * hopH);
    b.vx += (windPx * ROLL_SHARE - b.vx) * 0.35;
    b.omega += Math.sign(wind) * 3;
    b.grounded = false;
    b.hopWait = 0.5 + rand() * 0.4;
    ev.hopped = true;
    ev.gustHit = true;
  }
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
