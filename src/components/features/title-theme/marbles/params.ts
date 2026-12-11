/**
 * Authored params of the Oppenheimer skin (id `marbles`, now the Trinity
 * gadget) parsed into typed, clamped values. Pure; never throws.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface GadgetParams {
  /** 0.6..1.5 [1]: size multiplier (the default sphere is about 23% of the hero's height across). */
  size: number;
  /** 0..0.3 [0.03]: desktop: the gap between the logo's end and the tower frame, as a share of the hero's width. */
  gap: number;
  /** -0.2..1 [0]: phone: where the frame's left post is along the logo (0 = its left end). */
  phoneX: number;
  /** 0..0.6 [0.05]: phone: how far under the logo box's top the letter tops are, when the pixels cannot be read. */
  drop: number;
  /** 0..1 [1]: the flash's strength (0 = none). */
  flash: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.5 },
  gap: { default: 0.03, min: 0, max: 0.3 },
  phoneX: { default: 0, min: -0.2, max: 1 },
  drop: { default: 0.05, min: 0, max: 0.6 },
  flash: { default: 1, min: 0, max: 1 },
} satisfies ParamSpec<keyof GadgetParams>;

export const GADGET_DEFAULTS: GadgetParams = defaultsOf(SPEC);

export function parseGadgetParams(params: SkinParams): GadgetParams {
  return parseNumbers(SPEC, params);
}
