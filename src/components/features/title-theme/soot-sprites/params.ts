/**
 * Authored params of the soot-sprites skin (`layers.skin.params`, untyped)
 * parsed into typed, clamped values. Pure; never throws: a missing,
 * non-numeric or non-finite value takes the default.
 *
 * - count 3..9 [7]: sprites on the title (phones take at most 4).
 * - carriers 0..4 [3]: how many of them carry a lump of coal (phones at most 2,
 *   and never more than count - 1).
 * - size 0.7..1.4 [1]: scales the sprites (a body is about 6% of the hero's
 *   height across: ~32px on a desktop, ~26px on a phone).
 * - shy 0..2 [1]: how far the pointer has to be for them to hide (0 = never).
 * - seed 0..1e6 [129]: the crowd's starting places and habits.
 */

import type { SkinParams } from "../skin-params";

export interface SootParams {
  count: number;
  carriers: number;
  size: number;
  shy: number;
  seed: number;
}

export const SOOT_DEFAULTS: SootParams = { count: 7, carriers: 3, size: 1, shy: 1, seed: 129 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseSootParams(params: SkinParams): SootParams {
  const count = Math.round(num(params?.count, SOOT_DEFAULTS.count, 3, 9));
  const carriers = Math.round(num(params?.carriers, SOOT_DEFAULTS.carriers, 0, 4));
  return {
    count,
    carriers: Math.min(carriers, count - 1),
    size: num(params?.size, SOOT_DEFAULTS.size, 0.7, 1.4),
    shy: num(params?.shy, SOOT_DEFAULTS.shy, 0, 2),
    seed: Math.round(num(params?.seed, SOOT_DEFAULTS.seed, 0, 1e6)),
  };
}

/** The crowd for a viewport: phones take at most 4 sprites and 2 carriers. */
export function crowdFor(params: SootParams, phone: boolean): { count: number; carriers: number } {
  if (!phone) return { count: params.count, carriers: params.carriers };
  const count = Math.min(4, params.count);
  return { count, carriers: Math.min(2, params.carriers, count - 1) };
}
