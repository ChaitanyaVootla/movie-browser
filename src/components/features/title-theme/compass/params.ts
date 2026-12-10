/**
 * Authored params of the compass skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface CompassParams {
  /** 0.7..1.4 [1]: size multiplier (the box is ~17% of the hero's height across on desktop). */
  size: number;
  /** 0.08..0.6 [0.14]: damping ratio of the needle. Low = more swings before it settles. */
  damping: number;
  /** 0.6..1.6 [1]: how fast the needle swings (scales its natural frequency). */
  swing: number;
  /** 0..1 [0.8, 0.38]: the point in the backdrop the needle likes to find (the Black Pearl), shares of the image. */
  wantX: number;
  wantY: number;
  /** 0..1 [0.5]: how worn the box is (chips in the lacquer, green on the brass). For the sequels. */
  wear: number;
}

export const COMPASS_DEFAULTS: CompassParams = {
  size: 1,
  damping: 0.14,
  swing: 1,
  wantX: 0.8,
  wantY: 0.38,
  wear: 0.5,
};

function num(raw: number | string | boolean | undefined | null, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseCompassParams(params: SkinParams): CompassParams {
  const d = COMPASS_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.7, 1.4),
    damping: num(params?.damping, d.damping, 0.08, 0.6),
    swing: num(params?.swing, d.swing, 0.6, 1.6),
    wantX: num(params?.wantX, d.wantX, 0, 1),
    wantY: num(params?.wantY, d.wantY, 0, 1),
    wear: num(params?.wear, d.wear, 0, 1),
  };
}
