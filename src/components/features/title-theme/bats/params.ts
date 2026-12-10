/**
 * Authored params of the bats skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface BatsParams {
  /** 0.6..1.5 [1]: size multiplier (a hanging bat is about 8.5% of the hero's height). */
  size: number;
  /** 3..12 [8]: how many hang under the logo on desktop (a phone takes three fewer, at least 3). */
  count: number;
  /** 0..2 [1]: how often one stirs in its sleep (0 = never). */
  restless: number;
  /**
   * 0 or 1 [1]: where they go when the letters have no clear room under them (a tagline right
   * under the logo). 1 = they hang from the top edge of the hero instead, full size; 0 = only
   * the ones that fit under a letter hang, shortened, and none if none fit.
   */
  ceiling: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  count: { default: 8, min: 3, max: 12, int: true },
  restless: { default: 1, min: 0, max: 2 },
  ceiling: { default: 1, min: 0, max: 1, int: true },
} satisfies ParamSpec<keyof BatsParams>;

export const BATS_DEFAULTS: BatsParams = defaultsOf(SPEC);

export function parseBatsParams(params: SkinParams): BatsParams {
  return parseNumbers(SPEC, params);
}
