/**
 * Authored params of the web skin (`layers.skin.params`, untyped) parsed into
 * typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface WebParams {
  /** 3..5 [5]: strands strung on the title at load (desktop; a phone takes 3). */
  strands: number;
  /** 0.03..0.18 [0.1]: how far a strand hangs, a share of its span. */
  sag: number;
  /** 0.6..1.6 [1]: line width multiplier (2px at 1). */
  width: number;
  /** 4..40 s [9]: mean time between the small shivers that run along a strand. */
  shiverEvery: number;
  /** 0..1 [0.52, 0.22]: the mask in the backdrop image (share of the image), kept clear. */
  faceX: number;
  faceY: number;
  /** 0..0.3 [0.075]: radius kept clear around the mask, a share of the hero's width. */
  faceR: number;
}

const SPEC = {
  strands: { default: 5, min: 3, max: 5, int: true },
  sag: { default: 0.1, min: 0.03, max: 0.18 },
  width: { default: 1, min: 0.6, max: 1.6 },
  shiverEvery: { default: 9, min: 4, max: 40 },
  faceX: { default: 0.52, min: 0, max: 1 },
  faceY: { default: 0.22, min: 0, max: 1 },
  faceR: { default: 0.075, min: 0, max: 0.3 },
} satisfies ParamSpec<keyof WebParams>;

export const WEB_DEFAULTS: WebParams = defaultsOf(SPEC);

export function parseWebParams(params: SkinParams): WebParams {
  return parseNumbers(SPEC, params);
}
