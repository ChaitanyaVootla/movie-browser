/**
 * The rose's loose petals, as pure state: which are still on the bloom, the
 * one falling (a slow, swaying fall: this is an enchantment, not gravity),
 * and those lying on the plinth until they fade.
 *
 * Units: the object's height is 1, the origin is the middle of the plinth's
 * foot, y runs up as negative.
 */

import { clamp } from "../kit/geometry";

/** The bloom's middle, and the top of the plinth the petals come to rest on. */
export const BLOOM = { x: 0.012, y: -0.585, r: 0.082 } as const;
export const FLOOR_Y = -0.1;
export const PETAL_LEN = 0.078;
/** Places round the bloom where a loose petal sits: angle (radians, 0 = right, positive = down) and tilt. */
export const SLOTS = [
  { a: 2.5, tilt: 0.9 },
  { a: 0.62, tilt: -0.85 },
  { a: 1.95, tilt: 0.45 },
  { a: 1.2, tilt: -0.35 },
  { a: 3.25, tilt: 1.5 },
  { a: -0.12, tilt: -1.45 },
] as const;

export interface Petal {
  slot: number;
  state: "on" | "falling" | "lying" | "gone";
  /** Seconds in the current state. */
  t: number;
  x: number;
  y: number;
  rot: number;
  /** -1..1: how much of its face we see (it turns over as it falls). */
  face: number;
  /** 0..1. */
  alpha: number;
  /** Its own sway: amplitude, speed, phase, and where it will lie. */
  amp: number;
  w: number;
  ph: number;
  x0: number;
  restX: number;
}

export function slotPoint(slot: number): { x: number; y: number; rot: number } {
  const s = SLOTS[slot % SLOTS.length];
  return { x: BLOOM.x + Math.cos(s.a) * BLOOM.r * 0.72, y: BLOOM.y + Math.sin(s.a) * BLOOM.r * 0.62, rot: s.tilt };
}

export function createPetals(): Petal[] {
  return SLOTS.map((_, slot) => {
    const p = slotPoint(slot);
    return { slot, state: "on", t: 0, x: p.x, y: p.y, rot: p.rot, face: 1, alpha: 1, amp: 0, w: 0, ph: 0, x0: p.x, restX: 0 };
  });
}

/** How many are still on the bloom. */
export function attached(petals: readonly Petal[]): number {
  return petals.filter((p) => p.state === "on").length;
}

/** Lets one petal go (the lowest still attached first). `rnd` gives three numbers in 0..1. Returns it, or null. */
export function dropPetal(petals: Petal[], rnd: () => number): Petal | null {
  const p = petals.filter((q) => q.state === "on").sort((a, b) => b.y - a.y)[0];
  if (!p) return null;
  p.state = "falling";
  p.t = 0;
  p.x0 = p.x;
  p.amp = 0.03 + rnd() * 0.035;
  p.w = 2.1 + rnd() * 1.1;
  p.ph = rnd() * 6.28;
  p.restX = clamp(p.x + (rnd() - 0.5) * 0.2, -0.13, 0.13);
  return p;
}

const FALL_SPEED = 0.15;
const LIE_S = 34;
const FADE_S = 4;
const GROW_S = 5;

/** Steps every petal by dt seconds. Returns true while anything is moving or fading. */
export function stepPetals(petals: Petal[], dt: number): boolean {
  let moving = false;
  for (const p of petals) {
    p.t += dt;
    if (p.state === "falling") {
      moving = true;
      // It lets go slowly, then falls at an even, drifting pace.
      const ease = clamp(p.t / 0.9, 0, 1);
      p.y += FALL_SPEED * (0.25 + 0.75 * ease) * dt * (1 + 0.35 * Math.cos(p.w * 2 * p.t + p.ph));
      const drift = clamp((p.y - (BLOOM.y + 0.04)) / (FLOOR_Y - BLOOM.y), 0, 1);
      const sway = Math.sin(p.w * p.t + p.ph) * p.amp * ease;
      p.x = p.x0 + (p.restX - p.x0) * drift + sway * (1 - drift * 0.7);
      p.rot = slotPoint(p.slot).rot * (1 - ease) + Math.cos(p.w * p.t + p.ph) * 0.9 * ease;
      p.face = Math.cos(p.t * 1.9 + p.ph);
      const floor = FLOOR_Y - 0.012 + Math.abs(p.restX) * 0.05;
      if (p.y >= floor) {
        p.y = floor;
        p.state = "lying";
        p.t = 0;
        p.rot = Math.PI / 2 + (p.restX > 0 ? 0.25 : -0.25);
        p.face = 0.42;
      }
    } else if (p.state === "lying") {
      if (p.t > LIE_S) {
        moving = true;
        p.alpha = clamp(1 - (p.t - LIE_S) / FADE_S, 0, 1);
        if (p.alpha <= 0) {
          p.state = "gone";
          p.t = 0;
        }
      }
    } else if (p.state === "gone") {
      // The rose is not done yet: the petal is back on the bloom, faintly, then whole.
      moving = true;
      const s = slotPoint(p.slot);
      p.x = s.x;
      p.y = s.y;
      p.rot = s.rot;
      p.face = 1;
      p.alpha = clamp(p.t / GROW_S, 0, 1);
      if (p.alpha >= 1) {
        p.state = "on";
        p.t = 0;
      }
    }
  }
  return moving;
}

/** Seconds until the next petal that is lying starts to fade (Infinity when none). */
export function nextFadeIn(petals: readonly Petal[]): number {
  let s = Infinity;
  for (const p of petals) if (p.state === "lying") s = Math.min(s, Math.max(0, LIE_S - p.t));
  return s;
}
