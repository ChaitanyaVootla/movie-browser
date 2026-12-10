/**
 * Authored params of the paint-can skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface PaintCanParams {
  /** 0.7..1.4 [1]: size multiplier (the can is ~20% of the hero's height across on desktop). */
  size: number;
  /** 10..40 [30]: the big swing's widest angle in degrees (the layout lowers it to stay off the logo and the face). */
  swing: number;
  /** 1.6..3.4 [2.5]: seconds per full swing. */
  period: number;
  /** 0..1 [0.7, 0.3]: a face in the backdrop to stay off, as shares of the image. */
  faceX: number;
  faceY: number;
  /** 0..0.2 [0.085]: that face's radius as a share of the hero's width. 0 = no face. */
  faceR: number;
}

const SPEC = {
  size: { default: 1, min: 0.7, max: 1.4 },
  swing: { default: 30, min: 10, max: 40 },
  period: { default: 2.5, min: 1.6, max: 3.4 },
  faceX: { default: 0.7, min: 0, max: 1 },
  faceY: { default: 0.3, min: 0, max: 1 },
  faceR: { default: 0.085, min: 0, max: 0.2 },
} satisfies ParamSpec<keyof PaintCanParams>;

export const PAINT_CAN_DEFAULTS: PaintCanParams = defaultsOf(SPEC);

export function parsePaintCanParams(params: SkinParams): PaintCanParams {
  return parseNumbers(SPEC, params);
}
