/**
 * Authored params of the raven skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface RavenParams {
  /** 0.6..1.5 [1]: size multiplier (standing, he is about 22% of the hero's height, 28% with the tail). */
  size: number;
  /** 0..1 [0.87]: where along the logo he first stands (0 = left end). */
  perch: number;
  /** 0..2 [1]: how often he does something on his own (0 = hardly ever). */
  restless: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  perch: { default: 0.87, min: 0, max: 1 },
  restless: { default: 1, min: 0, max: 2 },
} satisfies ParamSpec<keyof RavenParams>;

export const RAVEN_DEFAULTS: RavenParams = defaultsOf(SPEC);

export function parseRavenParams(params: SkinParams): RavenParams {
  return parseNumbers(SPEC, params);
}
