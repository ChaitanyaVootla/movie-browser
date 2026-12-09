/**
 * Authored params of the Inception totem skin (`layers.skin.params`, untyped)
 * parsed into typed, clamped values. Pure; never throws: a missing,
 * non-numeric or non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface TotemParams {
  /** 0.6..1.6 [1]: the top's height multiplier (11% of the picture at 1). */
  size: number;
  /** 0.5..2 [1]: how fast the cycle turns (2 = steady half as long, wobbles twice as often). */
  pace: number;
  /** 0..1 [1]: how far the deep wobble goes (0 = every wobble is a normal one). */
  depth: number;
}

export const TOTEM_DEFAULTS: TotemParams = { size: 1, pace: 1, depth: 1 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseTotemParams(params: SkinParams): TotemParams {
  const d = TOTEM_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.6, 1.6),
    pace: num(params?.pace, d.pace, 0.5, 2),
    depth: num(params?.depth, d.depth, 0, 1),
  };
}
