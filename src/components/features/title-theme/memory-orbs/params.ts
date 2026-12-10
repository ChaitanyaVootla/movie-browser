/**
 * Authored params of the memory-orbs skin (`layers.skin.params`, untyped),
 * parsed into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface OrbsParams {
  /** 3..7 [7]: orbs on desktop; fewer when the logo's letter tops are too short to hold them at a readable size. */
  count: number;
  /** 2..5 [5]: the same on a phone. */
  phoneCount: number;
  /** 0.7..1.3 [1]: size multiplier (the default is 8% of the hero's height, less when the logo is short). */
  size: number;
  /** 4..20 s [7.5]: mean time between two spontaneous rolls (each wait is this +/- 20%). */
  every: number;
}

const SPEC = {
  count: { default: 7, min: 3, max: 7, int: true },
  phoneCount: { default: 5, min: 2, max: 5, int: true },
  size: { default: 1, min: 0.7, max: 1.3 },
  every: { default: 7.5, min: 4, max: 20 },
} satisfies ParamSpec<keyof OrbsParams>;

export const ORBS_DEFAULTS: OrbsParams = defaultsOf(SPEC);

export function parseOrbsParams(params: SkinParams): OrbsParams {
  return parseNumbers(SPEC, params);
}
