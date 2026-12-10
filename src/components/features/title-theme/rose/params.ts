/**
 * Authored params of the rose skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface RoseParams {
  /** 0.6..1.5 [1]: size multiplier (the default bell is about 36% of the hero's height). */
  size: number;
  /** 0..1 [0 = beside the logo]: the bell's centre as a share of the hero's width on desktop. */
  x: number;
  /** 0..1 [0 = level with the logo's foot]: the plinth's foot as a share of the hero's height on desktop. */
  y: number;
  /** 0..1 [0.14]: the bell's centre as a share of the width on a phone. */
  phoneX: number;
  /** 0..3 [1]: how often a petal falls on its own (0 = only on a click). */
  fall: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  x: { default: 0, min: 0, max: 1 },
  y: { default: 0, min: 0, max: 1 },
  phoneX: { default: 0.14, min: 0, max: 1 },
  fall: { default: 1, min: 0, max: 3 },
} satisfies ParamSpec<keyof RoseParams>;

export const ROSE_DEFAULTS: RoseParams = defaultsOf(SPEC);

export function parseRoseParams(params: SkinParams): RoseParams {
  return parseNumbers(SPEC, params);
}
