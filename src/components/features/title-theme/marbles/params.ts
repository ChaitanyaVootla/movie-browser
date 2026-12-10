/**
 * Authored params of the marbles skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface MarblesParams {
  /** 0.6..1.5 [1]: size multiplier (the default bowl is about 22% of the hero's height). */
  size: number;
  /** 0..1 [0.24]: where the bowl stands along the logo on desktop (0 = left end). */
  x: number;
  /** 0..1 [0.2]: the same on a phone. */
  phoneX: number;
  /** 0..0.6 [0.05]: how far under the logo box's top the letter tops are, when the pixels cannot be read. */
  drop: number;
  /** 0..26 [9]: marbles in the bowl to start with. */
  start: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  x: { default: 0.24, min: 0, max: 1 },
  phoneX: { default: 0.2, min: 0, max: 1 },
  drop: { default: 0.05, min: 0, max: 0.6 },
  start: { default: 9, min: 0, max: 26, int: true },
} satisfies ParamSpec<keyof MarblesParams>;

export const MARBLES_DEFAULTS: MarblesParams = defaultsOf(SPEC);

export function parseMarblesParams(params: SkinParams): MarblesParams {
  return parseNumbers(SPEC, params);
}
