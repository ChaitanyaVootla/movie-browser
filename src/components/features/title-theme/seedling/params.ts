/**
 * Authored params of the seedling skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface SeedlingParams {
  /** 0.6..1.5 [1]: size multiplier (the default boot is about 16% of the hero's height). */
  size: number;
  /** 0..1 [0.33]: where the boot stands along the logo on desktop (0 = left end). */
  x: number;
  /** 0..1 [0.33]: the same on a phone. */
  phoneX: number;
  /** 0..0.6 [0.17]: how far under the logo box's top the letter tops are, when the pixels cannot be read. */
  drop: number;
  /** 3..9 [3]: leaves to start with. */
  leaves: number;
  /** 0..2 [1]: how often a breath of wind comes (0 = never). */
  breeze: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  x: { default: 0.33, min: 0, max: 1 },
  phoneX: { default: 0.33, min: 0, max: 1 },
  drop: { default: 0.17, min: 0, max: 0.6 },
  leaves: { default: 3, min: 3, max: 9, int: true },
  breeze: { default: 1, min: 0, max: 2 },
} satisfies ParamSpec<keyof SeedlingParams>;

export const SEEDLING_DEFAULTS: SeedlingParams = defaultsOf(SPEC);

export function parseSeedlingParams(params: SkinParams): SeedlingParams {
  return parseNumbers(SPEC, params);
}
