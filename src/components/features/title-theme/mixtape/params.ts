/**
 * Authored params of the mixtape skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface MixtapeParams {
  /** 0.6..1.5 [1]: size multiplier (the default is ~11% of the hero's width on desktop). */
  size: number;
  /** 1..3 [1]: the volume number written on the label ("Awesome Mix Vol. N"). */
  vol: number;
  /** 0.05..0.95 [0.35]: where the tape starts, the share already on the take-up (right) reel. */
  start: number;
  /** -20..20 degrees [7]: the cassette's resting roll. */
  roll: number;
}

export const MIXTAPE_DEFAULTS: MixtapeParams = { size: 1, vol: 1, start: 0.35, roll: 7 };

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseMixtapeParams(params: SkinParams): MixtapeParams {
  const d = MIXTAPE_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.6, 1.5),
    vol: Math.round(num(params?.vol, d.vol, 1, 3)),
    start: num(params?.start, d.start, 0.05, 0.95),
    roll: num(params?.roll, d.roll, -20, 20),
  };
}
