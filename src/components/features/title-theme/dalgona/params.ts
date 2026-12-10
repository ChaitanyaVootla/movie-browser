/**
 * Authored params of the dalgona skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface DalgonaParams {
  /** 0.6..1.5 [1]: size multiplier (the default candy is about 30% of the hero's height across). */
  size: number;
  /** 0..1 [0.322, 0.34]: the centre on desktop, shares of the hero's width and height. */
  x: number;
  y: number;
  /** 1..6 [3]: cracks before it snaps. */
  cracks: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  x: { default: 0.322, min: 0, max: 1 },
  y: { default: 0.34, min: 0, max: 1 },
  cracks: { default: 3, min: 1, max: 6, int: true },
} satisfies ParamSpec<keyof DalgonaParams>;

export const DALGONA_DEFAULTS: DalgonaParams = defaultsOf(SPEC);

export function parseDalgonaParams(params: SkinParams): DalgonaParams {
  return parseNumbers(SPEC, params);
}
