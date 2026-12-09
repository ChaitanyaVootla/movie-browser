/**
 * Authored params of the snap-dust skin (`layers.skin.params`, untyped) parsed
 * into typed values. Pure; never throws: anything missing or unknown takes the
 * default.
 */

import type { SkinParams } from "../skin-params";

/**
 * "snap" (Infinity War): half the letters turn to ash and drift away, then come
 * back. "return" (Endgame): the snap run backwards; the logo loads half there
 * and its lost letters flow home.
 */
export type SnapVariant = "snap" | "return";

export interface SnapParams {
  variant: SnapVariant;
  /** 0.5..1.5 [1]: multiplies how many flakes the logo is cut into. */
  flakes: number;
}

export const SNAP_DEFAULTS: SnapParams = { variant: "snap", flakes: 1 };

export function parseSnapParams(params: SkinParams): SnapParams {
  const rawVariant = params?.variant;
  const variant: SnapVariant =
    typeof rawVariant === "string" && rawVariant.trim().toLowerCase() === "return" ? "return" : "snap";
  const rawFlakes = params?.flakes;
  const n =
    typeof rawFlakes === "number"
      ? rawFlakes
      : typeof rawFlakes === "string" && rawFlakes.trim() !== ""
        ? Number(rawFlakes)
        : NaN;
  const flakes = Number.isFinite(n) ? Math.min(1.5, Math.max(0.5, n)) : SNAP_DEFAULTS.flakes;
  return { variant, flakes };
}
