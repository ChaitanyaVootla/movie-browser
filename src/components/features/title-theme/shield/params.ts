/**
 * Authored params of the shield skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface ShieldParams {
  /** 0.6..1.5 [1]: size multiplier (the default shield is about 24% of the hero's height across). */
  size: number;
  /** 0..1 [0.8]: where it stands along the logo on desktop (0 = left end). */
  x: number;
  /** 0..1 [0.16]: the same on a phone. */
  phoneX: number;
  /** 0..0.6 [0.04]: how far under the logo box's top the letter tops are, when the pixels cannot be read. */
  drop: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  x: { default: 0.8, min: 0, max: 1 },
  phoneX: { default: 0.16, min: 0, max: 1 },
  drop: { default: 0.04, min: 0, max: 0.6 },
} satisfies ParamSpec<keyof ShieldParams>;

export const SHIELD_DEFAULTS: ShieldParams = defaultsOf(SPEC);

export function parseShieldParams(params: SkinParams): ShieldParams {
  return parseNumbers(SPEC, params);
}
