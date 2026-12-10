/**
 * Authored params of the frost skin (`layers.skin.params`, untyped) parsed into
 * typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface FrostParams {
  /** 0.6..1.4 [1]: length multiplier of the ferns. */
  size: number;
  /** 0.3..0.5 [0.45]: desktop, how far right the frost may reach, a share of the hero's width. */
  reach: number;
  /** 12..60 s [25]: mean rest before the outer frost melts back and regrows (±5 s). */
  every: number;
  /** 0.6..1.4 [1]: brightness of the ice. */
  strength: number;
}

export const FROST_DEFAULTS: FrostParams = { size: 1, reach: 0.45, every: 25, strength: 1 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseFrostParams(params: SkinParams): FrostParams {
  const d = FROST_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.6, 1.4),
    reach: num(params?.reach, d.reach, 0.3, 0.5),
    every: num(params?.every, d.every, 12, 60),
    strength: num(params?.strength, d.strength, 0.6, 1.4),
  };
}
