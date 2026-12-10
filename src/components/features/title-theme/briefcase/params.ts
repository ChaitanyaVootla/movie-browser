/**
 * Authored params of the briefcase skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface BriefcaseParams {
  /** 0.7..1.4 [1]: size multiplier (the case is ~44% of the hero's height wide on desktop). */
  size: number;
  /** 0.8..4 [1.7]: seconds the lid stays up. */
  hold: number;
  /** 0..0.7 [0.45]: how much gold shows along the seam while it is shut and left alone. */
  leak: number;
  /** 4..20 [6]: seconds between two swells of the seam's light. */
  rest: number;
}

const SPEC = {
  size: { default: 1, min: 0.7, max: 1.4 },
  hold: { default: 1.7, min: 0.8, max: 4 },
  leak: { default: 0.45, min: 0, max: 0.7 },
  rest: { default: 6, min: 4, max: 20 },
} satisfies ParamSpec<keyof BriefcaseParams>;

export const BRIEFCASE_DEFAULTS: BriefcaseParams = defaultsOf(SPEC);

export function parseBriefcaseParams(params: SkinParams): BriefcaseParams {
  return parseNumbers(SPEC, params);
}
