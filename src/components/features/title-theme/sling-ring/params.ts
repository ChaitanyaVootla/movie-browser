/**
 * Authored params of the sling-ring skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import { defaultsOf, parseNumbers, type ParamSpec } from "../kit/params";
import type { SkinParams } from "../skin-params";

export interface SlingRingParams {
  /** 0.14..0.30 [0.26]: the portal's width when open, a share of the hero's height (desktop). */
  size: number;
  /** 0.15..0.45 [0.3]: the portal's width on a phone, a share of the picture's width. */
  phoneSize: number;
  /** 0..1 [0.3, 0.25]: where it opens by itself (shares of the hero), before keeping clear of the logo. */
  homeX: number;
  homeY: number;
  /** 0.4..2 [1]: how many sparks it sheds. */
  sparks: number;
  /** 6..30 s [12, 18]: how long it stays open; 3..20 s [6, 10]: how long it rests closed. */
  openMin: number;
  openMax: number;
  restMin: number;
  restMax: number;
  /** 0..1 [0.49, 0.09]: the head in the backdrop image (shares of the image), kept clear. */
  faceX: number;
  faceY: number;
  /** 0..0.3 [0.06]: radius kept clear around the head, a share of the hero's width. */
  faceR: number;
  /** 0..1 [0.39, 0.6]: the figure's band in the image (shares of its width), kept clear below the head. */
  figureX0: number;
  figureX1: number;
}

const SPEC = {
  size: { default: 0.26, min: 0.14, max: 0.3 },
  phoneSize: { default: 0.3, min: 0.15, max: 0.45 },
  homeX: { default: 0.3, min: 0, max: 1 },
  homeY: { default: 0.25, min: 0, max: 1 },
  sparks: { default: 1, min: 0.4, max: 2 },
  openMin: { default: 12, min: 6, max: 30 },
  openMax: { default: 18, min: 6, max: 30 },
  restMin: { default: 6, min: 3, max: 20 },
  restMax: { default: 10, min: 3, max: 20 },
  faceX: { default: 0.49, min: 0, max: 1 },
  faceY: { default: 0.09, min: 0, max: 1 },
  faceR: { default: 0.06, min: 0, max: 0.3 },
  figureX0: { default: 0.39, min: 0, max: 1 },
  figureX1: { default: 0.6, min: 0, max: 1 },
} satisfies ParamSpec<keyof SlingRingParams>;

export const SLING_RING_DEFAULTS: SlingRingParams = defaultsOf(SPEC);

export function parseSlingRingParams(params: SkinParams): SlingRingParams {
  const p = parseNumbers(SPEC, params);
  // Keep the ranges ordered whatever was authored.
  if (p.openMax < p.openMin) p.openMax = p.openMin;
  if (p.restMax < p.restMin) p.restMax = p.restMin;
  if (p.figureX1 < p.figureX0) p.figureX1 = p.figureX0;
  return p;
}
