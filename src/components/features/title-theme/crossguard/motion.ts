/** What the cracked crystal does: how long, how bright and how angry the blade is, at rest and through an overload. Pure. */
import { clamp, lerp, smoothstep } from "../kit";

export interface Fire {
  /** Shares of full length: the blade, the left and the right vent. */
  len: number;
  left: number;
  right: number;
  power: number;
  rage: number;
  /** Heat left in the mouths, and the steam off them. */
  ember: number;
  smoke: number;
  /** How hard the hilt shakes, 0..1. */
  shake: number;
}
export const REST: Readonly<Fire> = { len: 1, left: 1, right: 1, power: 1, rage: 0, ember: 0, smoke: 0, shake: 0 };

/** The overload: it swells and roars, gutters, is out, strikes again (the blade, then each vent), and calms down. */
export const OVERLOAD = { swell: 1.1, gutter: 1.65, strike: 2.45, end: 4.4 } as const;

/** Dying in jerks: it falls, catches, falls further. */
function gutterLen(k: number): number {
  if (k < 0.22) return lerp(1.08, 0.6, k / 0.22);
  if (k < 0.45) return lerp(0.6, 0.78, (k - 0.22) / 0.23);
  if (k < 0.62) return lerp(0.78, 0.24, (k - 0.45) / 0.17);
  if (k < 0.8) return lerp(0.24, 0.4, (k - 0.62) / 0.18);
  return lerp(0.4, 0, (k - 0.8) / 0.2);
}
const strike = (t: number, dur: number): number => (t <= 0 ? 0 : t >= dur * 2.6 ? 1 : t < dur ? 1.07 * (1 - (1 - t / dur) ** 3) : lerp(1.07, 1, (t - dur) / (dur * 1.6)));

/** The fire `t` seconds after the click. */
export function overload(t: number): Fire {
  const { swell, gutter, strike: at, end } = OVERLOAD;
  if (t < 0 || t >= end) return { ...REST };
  if (t < swell) {
    const k = (t / swell) ** 1.6;
    return { len: 1 + 0.08 * k, left: 1 + 0.75 * k, right: 1 + 0.6 * k, power: 1 + 0.5 * k, rage: 0.35 + 2 * k, ember: 0, smoke: 0, shake: 0.15 + 0.85 * k };
  }
  if (t < gutter) {
    const k = (t - swell) / (gutter - swell);
    const cut = Math.sin(t * 74) + 0.7 * Math.sin(t * 113) > -0.35 ? 1 : 0.22;
    return { len: gutterLen(k), left: 1.75 * clamp(1 - k * 2.6, 0, 1), right: 1.6 * clamp(1.5 - k * 2.4, 0, 1), power: cut * lerp(1.35, 0.7, k), rage: 1.6, ember: k, smoke: 0, shake: 0.7 * (1 - k) };
  }
  if (t < at) {
    const k = (t - gutter) / (at - gutter);
    return { len: 0, left: 0, right: 0, power: 0, rage: 0, ember: lerp(1, 0.4, k), smoke: smoothstep(0, 0.25, k), shake: 0 };
  }
  const s = t - at;
  const calm = 1 - smoothstep(0.35, end - at, s);
  return {
    len: strike(s, 0.13),
    left: strike(s - 0.2, 0.08),
    right: strike(s - 0.29, 0.08),
    power: 1 + 0.75 * Math.exp(-s * 7),
    rage: 1.5 * calm,
    ember: 0.4 * Math.exp(-s * 5),
    smoke: Math.max(0, 1 - s * 7),
    shake: 0.55 * Math.exp(-s * 5),
  };
}

/** The hiss in its light: two smooth noises on top of each other, about -1..1, never periodic to the eye. */
export function hiss(t: number): number {
  return 0.45 * Math.sin(t * 13.7 + 1.9 * Math.sin(t * 5.3)) + 0.35 * Math.sin(t * 31.3 + 2.3 * Math.sin(t * 7.9)) + 0.2 * Math.sin(t * 57.1 + 3 * Math.sin(t * 11.7));
}

/** A flake meeting the blade: where along it (0..1), from which side, when. */
export interface Flake {
  at: number;
  side: 1 | -1;
  hit: number;
  seed: number;
}
/** Seconds from the first sight of a flake to the last of its steam. */
export const FLAKE_LIFE = { before: 0.3, after: 1.25 } as const;
export const flakeDone = (f: Flake, now: number): boolean => now - f.hit > FLAKE_LIFE.after;
