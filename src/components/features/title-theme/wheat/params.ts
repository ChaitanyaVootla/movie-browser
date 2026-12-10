/**
 * Authored params of the wheat skin (`layers.skin.params`, untyped) parsed into
 * typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface WheatParams {
  /** 30..200 [120]: stalks on desktop (a phone gets half). */
  stalks: number;
  /** 0.08..0.34 [0.14]: a stalk's typical height, a share of the hero's height (desktop). */
  height: number;
  /** 0.3..0.8 [0.55]: how far right the band reaches, a share of the hero's width (desktop). */
  reach: number;
  /** 3..20 s [6.5]: the average time between two waves of wind. */
  waveEvery: number;
  /** 0..2 [1]: how far the wind and the hand bend the stalks. */
  strength: number;
  /** 0.15..1 [0.4]: how much of a stalk shows behind the title's text rows and buttons. */
  dim: number;
}

const SPEC = {
  stalks: { default: 120, min: 30, max: 200, int: true },
  height: { default: 0.14, min: 0.08, max: 0.34 },
  reach: { default: 0.55, min: 0.3, max: 0.8 },
  waveEvery: { default: 6.5, min: 3, max: 20 },
  strength: { default: 1, min: 0, max: 2 },
  dim: { default: 0.4, min: 0.15, max: 1 },
} satisfies ParamSpec<keyof WheatParams>;

export const WHEAT_DEFAULTS: WheatParams = defaultsOf(SPEC);

export function parseWheatParams(params: SkinParams): WheatParams {
  return parseNumbers(SPEC, params);
}
