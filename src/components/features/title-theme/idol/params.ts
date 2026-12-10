/**
 * Authored params of the idol skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface IdolParams {
  /** 0.6..1.5 [1]: size multiplier (the default idol is about 19% of the hero's height, 36% with its pedestal). */
  size: number;
  /** 0..0.4 [0.105]: desktop: how far right of the logo's end it stands, as a share of the hero's width. */
  gap: number;
  /** -0.3..0.6 [0.04]: desktop: raises the pedestal, in idol heights (at 0 its top is 0.62 of an idol above the logo's bottom). */
  rise: number;
  /** 0..1 [0.115]: phone: its centre across the hero. */
  phoneX: number;
  /** -0.5..1.5 [0.42]: phone: the pedestal's top, as a share of the logo's height under the logo's top. */
  phoneY: number;
  /** 0..2 [1]: how much dust comes down. */
  dust: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  gap: { default: 0.105, min: 0, max: 0.4 },
  rise: { default: 0.04, min: -0.3, max: 0.6 },
  phoneX: { default: 0.115, min: 0, max: 1 },
  phoneY: { default: 0.42, min: -0.5, max: 1.5 },
  dust: { default: 1, min: 0, max: 2 },
} satisfies ParamSpec<keyof IdolParams>;

export const IDOL_DEFAULTS: IdolParams = defaultsOf(SPEC);

export function parseIdolParams(params: SkinParams): IdolParams {
  return parseNumbers(SPEC, params);
}
