/**
 * Authored params of the shield skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface ShieldParams {
  /** 0.6..1.5 [1]: size multiplier (the default shield is about 24% of the hero's height across). */
  size: number;
  /** 0..0.3 [0.028]: desktop: the gap between the logo's end and the crates, as a share of the hero's width. */
  gap: number;
  /** -0.2..1 [0]: phone: where the crates' left end is along the logo (0 = its left end). */
  phoneX: number;
  /** 0..0.6 [0.04]: phone: how far under the logo box's top the letter tops are, when the pixels cannot be read. */
  drop: number;
  /** 0.5..0.95 [0.84]: how far across the hero the throw reaches. */
  reach: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  gap: { default: 0.028, min: 0, max: 0.3 },
  phoneX: { default: 0, min: -0.2, max: 1 },
  drop: { default: 0.04, min: 0, max: 0.6 },
  reach: { default: 0.84, min: 0.5, max: 0.95 },
} satisfies ParamSpec<keyof ShieldParams>;

export const SHIELD_DEFAULTS: ShieldParams = defaultsOf(SPEC);

export function parseShieldParams(params: SkinParams): ShieldParams {
  return parseNumbers(SPEC, params);
}
