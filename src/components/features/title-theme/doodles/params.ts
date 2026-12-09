/**
 * Authored params of the doodles skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface DoodlesParams {
  /** 0.7..1.4 [1]: size multiplier for every doodle. */
  size: number;
  /** 1..4 [3]: doodles on the page at once on a desktop. */
  count: number;
  /** 1..3 [2]: doodles at once on a phone. */
  phoneCount: number;
  /** 6..60 s [12, 20]: one doodle is scribbled out and replaced after a random wait in this range. */
  swapMin: number;
  swapMax: number;
  /** 80..400 ms [150]: how often a finished line is redrawn ("boil"). */
  boilMs: number;
}

export const DOODLES_DEFAULTS: DoodlesParams = {
  size: 1,
  count: 3,
  phoneCount: 2,
  swapMin: 12,
  swapMax: 20,
  boilMs: 150,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseDoodlesParams(params: SkinParams): DoodlesParams {
  const d = DOODLES_DEFAULTS;
  const swapMin = num(params?.swapMin, d.swapMin, 6, 60);
  const swapMax = Math.max(swapMin, num(params?.swapMax, d.swapMax, 6, 60));
  return {
    size: num(params?.size, d.size, 0.7, 1.4),
    count: Math.round(num(params?.count, d.count, 1, 4)),
    phoneCount: Math.round(num(params?.phoneCount, d.phoneCount, 1, 3)),
    swapMin,
    swapMax,
    boilMs: Math.round(num(params?.boilMs, d.boilMs, 80, 400)),
  };
}
