/**
 * Authored params for the tumbleweed skin (`layers.skin.params`, untyped),
 * parsed into typed, clamped values. Pure; never throws: a missing,
 * non-numeric or non-finite value takes the default. The defaults are the
 * Breaking Bad pilot backdrop's (`/sp1RSDvoVsbvDouQx1A75ebU35e.jpg`).
 *
 * Every position is a fraction of the backdrop IMAGE (0 = left/top edge of the
 * picture, 1 = right/bottom), so it holds for any viewport the picture is
 * shown in.
 */

import type { SkinParams } from "../skin-params";

export interface TumbleweedParams {
  /** Where the sand meets the sky. Far tumbleweeds roll just under it. */
  horizon: number;
  /** The near ground line (the foreground), where the biggest tumbleweed rolls. */
  ground: number;
  /** The standing figure's span: tumbleweeds farther away than its feet pass behind it. */
  subjectLeft: number;
  subjectRight: number;
  /** The figure's feet (the depth that decides in front / behind). */
  subjectFoot: number;
  /** 1 = the wind blows left to right, -1 = right to left. */
  wind: 1 | -1;
  /** Wind strength multiplier. */
  strength: number;
  /** Seconds between crossings: a random gap in [minGap, maxGap]. */
  minGap: number;
  maxGap: number;
  /** "#rrggbb": recolours the straw and dust to this hue at the same lightness (the desert-wind preset); null = the pilot's ochre. */
  tint: string | null;
}

export const TUMBLEWEED_DEFAULTS: TumbleweedParams = {
  horizon: 0.685,
  ground: 0.935,
  subjectLeft: 0.37,
  subjectRight: 0.64,
  subjectFoot: 0.925,
  // The pink smoke in the pilot still drifts from the RV to the right.
  wind: 1,
  strength: 1,
  minGap: 8,
  maxGap: 20,
  tint: null,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/**
 * Ranges (default in brackets):
 * - horizon 0.3..0.9 [0.685]; ground 0.5..1 [0.935], kept at least 0.06 below the horizon
 *   (ground moves, never the horizon).
 * - subjectLeft / subjectRight 0..1 [0.37 / 0.64], swapped if reversed;
 *   subjectFoot 0.5..1 [0.925].
 * - wind: negative = -1, anything else = 1 [1]. strength 0.5..2 [1].
 * - minGap 4..40 s [8]; maxGap 5..60 s [20], at least minGap + 1.
 * - tint "#rrggbb" [none]; anything else = none.
 */
export function parseTumbleweedParams(params: SkinParams): TumbleweedParams {
  const d = TUMBLEWEED_DEFAULTS;
  const horizon = num(params?.horizon, d.horizon, 0.3, 0.9);
  let ground = num(params?.ground, d.ground, 0.5, 1);
  if (ground < horizon + 0.06) ground = Math.min(1, horizon + 0.06);
  let subjectLeft = num(params?.subjectLeft, d.subjectLeft, 0, 1);
  let subjectRight = num(params?.subjectRight, d.subjectRight, 0, 1);
  if (subjectRight < subjectLeft) [subjectLeft, subjectRight] = [subjectRight, subjectLeft];
  const subjectFoot = num(params?.subjectFoot, d.subjectFoot, 0.5, 1);
  const wind: 1 | -1 = num(params?.wind, d.wind, -1, 1) < 0 ? -1 : 1;
  const strength = num(params?.strength, d.strength, 0.5, 2);
  const minGap = num(params?.minGap, d.minGap, 4, 40);
  let maxGap = num(params?.maxGap, d.maxGap, 5, 60);
  if (maxGap < minGap + 1) maxGap = minGap + 1;
  const tint = typeof params?.tint === "string" && /^#[0-9a-fA-F]{6}$/.test(params.tint) ? params.tint.toLowerCase() : null;
  return { horizon, ground, subjectLeft, subjectRight, subjectFoot, wind, strength, minGap, maxGap, tint };
}
