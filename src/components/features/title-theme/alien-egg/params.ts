/**
 * Authored params of the alien-egg skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface AlienEggParams {
  /** 0.6..1.5 [1]: size multiplier (the default egg is about 30% of the hero's height). */
  size: number;
  /** 0..1 [0 = beside the logo]: the egg's centre as a share of the hero's width on desktop. */
  x: number;
  /** 0..1 [0 = just under the logo's foot]: the egg's base as a share of the hero's height on desktop. */
  y: number;
  /** 0..1 [0.8]: the egg's centre as a share of the width on a phone. */
  phoneX: number;
  /** 0..1.5 [1]: how much lit mist lies round its base (0 = none). */
  mist: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  x: { default: 0, min: 0, max: 1 },
  y: { default: 0, min: 0, max: 1 },
  phoneX: { default: 0.8, min: 0, max: 1 },
  mist: { default: 1, min: 0, max: 1.5 },
} satisfies ParamSpec<keyof AlienEggParams>;

export const ALIEN_EGG_DEFAULTS: AlienEggParams = defaultsOf(SPEC);

export function parseAlienEggParams(params: SkinParams): AlienEggParams {
  return parseNumbers(SPEC, params);
}
