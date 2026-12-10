/**
 * Authored params of the Time-Turner skin (`layers.skin.params`, untyped)
 * parsed into typed, clamped values. Pure; never throws: a missing,
 * non-numeric or non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface TurnerParams {
  /** 0.5..2 [1]: how fast the rings turn at rest (1 = outer 14 s, inner 9 s a turn). */
  speed: number;
  /** 0..1 [0.7]: the share of the sand in the upper bulb when the page opens. */
  sand: number;
}

export const TURNER_DEFAULTS: TurnerParams = { speed: 1, sand: 0.7 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseTurnerParams(params: SkinParams): TurnerParams {
  return {
    speed: num(params?.speed, TURNER_DEFAULTS.speed, 0.5, 2),
    sand: num(params?.sand, TURNER_DEFAULTS.sand, 0, 1),
  };
}
