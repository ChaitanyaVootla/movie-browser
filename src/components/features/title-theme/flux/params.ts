/**
 * Authored params of the flux skin (`layers.skin.params`, untyped) parsed into
 * typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface FluxParams {
  /** 0.6..1.5 [1]: size multiplier (the default box is ~20% of the hero's height). */
  size: number;
  /** 0.5..2 [1]: speed of the resting chase (2 = pulses twice as fast at rest). */
  pace: number;
  /** 2..20 s [5]: cool-down between two firings. */
  cooldown: number;
}

export const FLUX_DEFAULTS: FluxParams = { size: 1, pace: 1, cooldown: 5 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseFluxParams(params: SkinParams): FluxParams {
  const d = FLUX_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.6, 1.5),
    pace: num(params?.pace, d.pace, 0.5, 2),
    cooldown: num(params?.cooldown, d.cooldown, 2, 20),
  };
}
