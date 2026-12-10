/**
 * Authored params of the compass skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface CompassParams {
  /** 0.7..1.4 [1]: size multiplier (the box is ~17% of the hero's height across on desktop). */
  size: number;
  /** 0.08..0.6 [0.14]: damping ratio of the needle. Low = more swings before it settles. */
  damping: number;
  /** 0.6..1.6 [1]: how fast the needle swings (scales its natural frequency). */
  swing: number;
  /** 0..1 [0.8, 0.38]: the point in the backdrop the needle likes to find (the Black Pearl), shares of the image. */
  wantX: number;
  wantY: number;
  /** 0..1 [0.5]: how worn the box is (chips in the lacquer, green on the brass). For the sequels. */
  wear: number;
}

const SPEC = {
  size: { default: 1, min: 0.7, max: 1.4 },
  damping: { default: 0.14, min: 0.08, max: 0.6 },
  swing: { default: 1, min: 0.6, max: 1.6 },
  wantX: { default: 0.8, min: 0, max: 1 },
  wantY: { default: 0.38, min: 0, max: 1 },
  wear: { default: 0.5, min: 0, max: 1 },
} satisfies ParamSpec<keyof CompassParams>;

export const COMPASS_DEFAULTS: CompassParams = defaultsOf(SPEC);

export function parseCompassParams(params: SkinParams): CompassParams {
  return parseNumbers(SPEC, params);
}
