/**
 * Authored params of the amber skin (`layers.skin.params`, untyped) parsed into
 * typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface AmberParams {
  /** 0.7..1.4 [1]: size multiplier (the stone is ~24% of the hero's height across on desktop). */
  size: number;
  /** 3..20 [6]: seconds of dark between two passes of the light when nobody is holding it. */
  rest: number;
  /** 0.5..1.2 [0.8]: the light's reach behind the stone, in stone widths. */
  reach: number;
}

const SPEC = {
  size: { default: 1, min: 0.7, max: 1.4 },
  rest: { default: 6, min: 3, max: 20 },
  reach: { default: 0.8, min: 0.5, max: 1.2 },
} satisfies ParamSpec<keyof AmberParams>;

export const AMBER_DEFAULTS: AmberParams = defaultsOf(SPEC);

export function parseAmberParams(params: SkinParams): AmberParams {
  return parseNumbers(SPEC, params);
}
