/** The shield over time. Pure. */
import { smoothstep } from "../kit";

/** Seconds the threads take to climb, meet, and spread into a dome. */
export const WEAVE = 3;
/** One swell of light through the dome, seconds. */
export const SWELL = 3.4;
/** How fast the light moves in a swell, 0..1: it starts and ends still. */
export function swellRate(t: number): number {
  return t < 0 || t > SWELL ? 0 : smoothstep(0, 0.9, t) * (1 - smoothstep(SWELL - 1.3, SWELL, t));
}

/** Seconds from the click until the dome is whole and calm; the spell lands at LANDS. */
export const FIT = 4.6;
export const LANDS = 0.2;
export interface Strike {
  /** The spell on its way: 0 far off, 1 at the dome, 2 gone. */
  bolt: number;
  /** Seconds since it landed, -1 before. */
  since: number;
  /** Radius of the hole in the skin of light, and of the gap the threads still leave (they cross first). */
  hole: number;
  gap: number;
  /** Fire along the edge of the hole, 0..1. */
  heat: number;
  /** The whole dome lights up, 0..1. */
  flare: number;
}
export const WHOLE: Strike = { bolt: 2, since: -1, hole: 0, gap: 0, heat: 0, flare: 0 };
export function strike(t: number): Strike {
  if (t < 0 || t >= FIT) return WHOLE;
  if (t < LANDS) return { ...WHOLE, bolt: t / LANDS };
  const s = t - LANDS;
  const open = (1 - Math.exp(-s * 5.5)) * (0.34 + 0.1 * smoothstep(0.4, 1.5, s));
  return {
    bolt: 2,
    since: s,
    hole: open * (1 - smoothstep(1.75, 3.5, s)),
    gap: open * (1 - smoothstep(1.35, 2.6, s)),
    heat: smoothstep(0, 0.12, s) * (1 - smoothstep(1.9, 3.3, s)),
    flare: Math.exp(-s * 2.1) + 0.22 * smoothstep(2.9, 3.5, s) * (1 - smoothstep(3.6, 4.3, s)),
  };
}

export const RIPPLE_LIFE = 2.4;
export interface Ripple {
  at: [number, number, number];
  age: number;
  strength: number;
}
/** Three ripples at a time; a new one takes the place of the oldest. */
export function addRipple(ripples: Ripple[], at: Ripple["at"], strength: number): void {
  let oldest = 0;
  for (let i = 1; i < ripples.length; i++) if (ripples[i].age > ripples[oldest].age) oldest = i;
  ripples[oldest] = { at, age: 0, strength };
}
export const noRipples = (): Ripple[] => Array.from({ length: 3 }, () => ({ at: [0, 1, 0], age: RIPPLE_LIFE, strength: 0 }));
