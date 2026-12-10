/**
 * The wheat's motion, pure: every stalk is a damped spring that bends from its
 * root (one overshoot past upright, then it settles). Forces:
 *
 * - wind: a wave of leaning stalks that travels the band left to right every
 *   5 to 8 s (a Gaussian pulse moving at `speed`), calm between waves;
 * - the hand: a moving pointer bends the stalks under it in its direction of
 *   travel, by its speed (a slow stroke is gentle, a still pointer does nothing),
 *   and they spring back behind it one after another: a wake;
 * - a gust (click / tap): a ring spreading out from that point, each stalk
 *   leaning away from its centre as the ring passes;
 * - scroll: one push to the whole field, which rights itself.
 */

import { clamp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { AWN_REACH, type StalkSpot, type WheatScene } from "./layout";

export interface Stalk extends StalkSpot {
  /** Bend from the rest lean (rad) and its rate (rad/s). */
  theta: number;
  omega: number;
}

export interface Wave {
  startAt: number;
  /** Where the pulse starts (left of the band) and how fast it travels (px/s). */
  x0: number;
  speed: number;
  /** Pulse half-width (px) and its lean at the peak (rad). */
  sigma: number;
  amp: number;
}

export interface Gust {
  x: number;
  y: number;
  startAt: number;
}

export interface Field {
  stalks: Stalk[];
  waves: Wave[];
  gusts: Gust[];
  nextWaveAt: number;
}

export interface FieldTraits {
  /** Mean seconds between waves. */
  waveEvery: number;
  /** 0..2: how far wind, hand and gusts bend the stalks. */
  strength: number;
}

/** The hand, in layer space. `vx` is px/s; `fresh` = it moved within the last few frames. */
export interface Hand {
  x: number;
  y: number;
  vx: number;
  fresh: boolean;
}

/** The most a stalk bends either way (rad). */
export const MAX_BEND = 0.95;
/** Gust ring speed (px/s) and how far it travels before it is spent. */
export const GUST_SPEED = 520;
export const GUST_REACH = 1000;
/** The first wave comes soon after load, so the field is seen to live. */
export const FIRST_WAVE_MS = 1400;

export function createField(scene: WheatScene, now: number): Field {
  return {
    stalks: scene.stalks.map((s) => ({ ...s, theta: 0, omega: 0 })),
    waves: [],
    gusts: [],
    nextWaveAt: now + FIRST_WAVE_MS,
  };
}

/** Where a stalk is drawn: its stem as a constant-curvature arc (a quadratic curve) and the ear's angle. */
export interface StalkPose {
  rootX: number;
  rootY: number;
  ctrlX: number;
  ctrlY: number;
  tipX: number;
  tipY: number;
  /** The ear's angle from upright (its weight droops it a little further). */
  angle: number;
}

export function stalkPose(s: Stalk, groundY: number, out: StalkPose): StalkPose {
  const a = s.lean + s.theta;
  const L = s.length;
  out.rootX = s.x;
  out.rootY = groundY;
  if (Math.abs(a) < 1e-4) {
    out.tipX = s.x;
    out.tipY = groundY - L;
    out.ctrlX = s.x;
    out.ctrlY = groundY - L / 2;
  } else {
    const R = L / a;
    out.tipX = s.x + R * (1 - Math.cos(a));
    out.tipY = groundY - R * Math.sin(a);
    out.ctrlX = s.x;
    out.ctrlY = groundY - R * Math.tan(a / 2);
  }
  out.angle = a * 1.12;
  return out;
}

/** Starts a wave of wind now (the timer's, or a shoot hook's). */
export function startWave(field: Field, scene: WheatScene, traits: FieldTraits, rng: Rng, now: number): void {
  const sigma = clamp(scene.right * between(rng, 0.11, 0.16), 40, 140);
  // Crosses the band in 2.2 to 3 s.
  const speed = (scene.right + 4 * sigma) / between(rng, 2.2, 3);
  field.waves.push({ startAt: now, x0: -2 * sigma, speed, sigma, amp: between(rng, 0.26, 0.36) * traits.strength });
  field.nextWaveAt = now + traits.waveEvery * 1000 * between(rng, 0.77, 1.23);
}

export function addGust(field: Field, x: number, y: number, now: number): void {
  field.gusts.push({ x, y, startAt: now });
  if (field.gusts.length > 3) field.gusts.shift();
}

/** The page scrolled by `delta` px: the field leans with it (down = right) and rights itself. */
export function scrollPush(field: Field, delta: number, traits: FieldTraits): void {
  const push = clamp(delta * 0.016, -1.5, 1.5) * traits.strength;
  for (const s of field.stalks) s.omega += push * s.gain * (s.depth ? 1 : 0.7);
}

const pose: StalkPose = { rootX: 0, rootY: 0, ctrlX: 0, ctrlY: 0, tipX: 0, tipY: 0, angle: 0 };

/** One step of `dt` seconds. */
export function stepField(field: Field, dt: number, now: number, scene: WheatScene, traits: FieldTraits, rng: Rng, hand: Hand | null): void {
  if (now >= field.nextWaveAt) startWave(field, scene, traits, rng, now);
  field.waves = field.waves.filter((w) => w.x0 + (w.speed * (now - w.startAt)) / 1000 - 3 * w.sigma < scene.right + 40);
  field.gusts = field.gusts.filter((g) => (GUST_SPEED * (now - g.startAt)) / 1000 < GUST_REACH);
  const waveX = field.waves.map((w) => w.x0 + (w.speed * (now - w.startAt)) / 1000);
  const gustR = field.gusts.map((g) => (GUST_SPEED * (now - g.startAt)) / 1000);
  // The hand: only while it moves; a slow stroke bends gently (force ~ speed^2 up to 600 px/s).
  const handV = hand && hand.fresh ? clamp(hand.vx, -1800, 1800) : 0;
  const handPush = handV * Math.min(1, Math.abs(handV) / 600) * 0.052 * traits.strength;
  const reach = scene.phone ? 32 : 30;
  const steps = dt > 0.02 ? 2 : 1;
  const h = dt / steps;
  for (const s of field.stalks) {
    let force = 0;
    const w2 = s.w0 * s.w0;
    for (let i = 0; i < field.waves.length; i++) {
      const w = field.waves[i];
      const d = (s.x - waveX[i]) / w.sigma;
      if (d > -3 && d < 3) force += w2 * w.amp * s.gain * Math.exp(-d * d);
    }
    if (handPush !== 0 || gustR.length) {
      stalkPose(s, scene.groundY, pose);
      if (hand && handPush !== 0) {
        // Along the upper part of the stalk, ear and beard included.
        const top = pose.tipY - scene.ear * AWN_REACH - 6;
        const bottom = scene.groundY - s.length * 0.3;
        if (hand.y > top && hand.y < bottom) {
          // The stalk's x at the hand's height, roughly (straight line root -> tip).
          const k = clamp((scene.groundY - hand.y) / Math.max(1, scene.groundY - pose.tipY), 0, 1.4);
          const dx = (hand.x - (s.x + (pose.tipX - s.x) * k)) / reach;
          if (dx > -3 && dx < 3) force += handPush * Math.exp(-dx * dx) * (w2 / 36);
        }
      }
      for (let i = 0; i < field.gusts.length; i++) {
        const g = field.gusts[i];
        const ex = (pose.tipX + s.x) / 2 - g.x;
        const ey = pose.tipY - g.y;
        const dist = Math.hypot(ex, ey);
        const ring = (dist - gustR[i]) / 50;
        if (ring > -3 && ring < 3) {
          const away = ex / (Math.abs(ex) + 25);
          force += 17 * traits.strength * away * Math.exp(-ring * ring) * Math.exp(-dist / 700) * s.gain * (w2 / 36);
        }
      }
    }
    for (let k = 0; k < steps; k++) {
      const acc = force - w2 * s.theta - 2 * s.zeta * s.w0 * s.omega;
      s.omega += acc * h;
      s.theta += s.omega * h;
    }
    if (s.theta > MAX_BEND) {
      s.theta = MAX_BEND;
      if (s.omega > 0) s.omega = 0;
    } else if (s.theta < -MAX_BEND) {
      s.theta = -MAX_BEND;
      if (s.omega < 0) s.omega = 0;
    }
  }
}

/** Nothing moves and no wind is on the way through: the loop may sleep until the next wave. */
export function isCalm(field: Field): boolean {
  if (field.waves.length || field.gusts.length) return false;
  for (const s of field.stalks) if (Math.abs(s.theta) > 0.003 || Math.abs(s.omega) > 0.015) return false;
  return true;
}

/** Settles every stalk at once (end of motion, or before composing a still). */
export function settle(field: Field): void {
  for (const s of field.stalks) {
    s.theta = 0;
    s.omega = 0;
  }
}

/** Reduced motion: one composed frame, a wave caught mid-way through the band and a light stir elsewhere. */
export function composeStill(field: Field, scene: WheatScene): void {
  const c = scene.right * 0.62;
  const sigma = Math.max(50, scene.right * 0.14);
  for (const s of field.stalks) {
    const d = (s.x - c) / sigma;
    s.theta = 0.24 * s.gain * Math.exp(-d * d) + 0.05 * Math.sin(s.x * 0.021 + s.length * 0.05);
    s.omega = 0;
  }
}
