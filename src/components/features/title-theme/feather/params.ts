/**
 * Authored params of the feather skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface FeatherParams {
  /** 0.6..1.6 [1]: length multiplier (the default is ~13% of the hero's height). */
  size: number;
  /** 0..2 [1]: how often an updraft takes it back up (0 = only to keep it off the ground). */
  gusts: number;
  /** 20..240 s [60]: time aloft before it comes all the way down and lands. */
  landEvery: number;
  /** 0..1 [0.45]: where it lands, a share of the hero's width (desktop). */
  landX: number;
  /** 0..1 [0.70, 0.12]: the face in the backdrop image (share of the image), kept clear. */
  faceX: number;
  faceY: number;
  /** 0..0.4 [0.09]: radius kept clear around the face, a share of the hero's width. */
  faceR: number;
}

const SPEC = {
  size: { default: 1, min: 0.6, max: 1.6 },
  gusts: { default: 1, min: 0, max: 2 },
  landEvery: { default: 60, min: 20, max: 240 },
  landX: { default: 0.45, min: 0, max: 1 },
  faceX: { default: 0.7, min: 0, max: 1 },
  faceY: { default: 0.12, min: 0, max: 1 },
  faceR: { default: 0.09, min: 0, max: 0.4 },
} satisfies ParamSpec<keyof FeatherParams>;

export const FEATHER_DEFAULTS: FeatherParams = defaultsOf(SPEC);

export function parseFeatherParams(params: SkinParams): FeatherParams {
  return parseNumbers(SPEC, params);
}
