/**
 * Authored params of the cowboy-hat skin (`layers.skin.params`, untyped)
 * parsed into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface HatParams {
  /** 0.6..1.5 [1]: size multiplier (the default hat is about 23% of the hero's height wide). */
  size: number;
  /** 0..2 [0]: which corner it starts on (0 = the left one, 1 = the middle, 2 = the right). */
  start: number;
  /** 0..2 [1]: how strongly the pointer's wind moves it. */
  wind: number;
  /** 0..0.6 [0.05]: how far under the logo box's top the letter tops are, when the pixels cannot be read. */
  drop: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  start: { default: 0, min: 0, max: 2, int: true },
  wind: { default: 1, min: 0, max: 2 },
  drop: { default: 0.05, min: 0, max: 0.6 },
} satisfies ParamSpec<keyof HatParams>;

export const HAT_DEFAULTS: HatParams = defaultsOf(SPEC);

export function parseHatParams(params: SkinParams): HatParams {
  return parseNumbers(SPEC, params);
}
