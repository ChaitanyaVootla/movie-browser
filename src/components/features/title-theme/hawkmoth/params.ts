/**
 * Authored params of the hawkmoth skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface HawkmothParams {
  /** 0.6..1.5 [1]: size multiplier (the default body is about 12% of the hero's height; open wings span 2.5 bodies). */
  size: number;
  /** 0..1 [0.62]: where along the logo it first rests (0 = left end). */
  perch: number;
  /** 0..2 [1]: how often it opens its wings on its own (0 = never). */
  restless: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  perch: { default: 0.62, min: 0, max: 1 },
  restless: { default: 1, min: 0, max: 2 },
} satisfies ParamSpec<keyof HawkmothParams>;

export const HAWKMOTH_DEFAULTS: HawkmothParams = defaultsOf(SPEC);

export function parseHawkmothParams(params: SkinParams): HawkmothParams {
  return parseNumbers(SPEC, params);
}
