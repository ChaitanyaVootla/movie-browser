/**
 * Authored params of the feather skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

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

export const FEATHER_DEFAULTS: FeatherParams = {
  size: 1,
  gusts: 1,
  landEvery: 60,
  landX: 0.45,
  faceX: 0.7,
  faceY: 0.12,
  faceR: 0.09,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseFeatherParams(params: SkinParams): FeatherParams {
  const d = FEATHER_DEFAULTS;
  return {
    size: num(params?.size, d.size, 0.6, 1.6),
    gusts: num(params?.gusts, d.gusts, 0, 2),
    landEvery: num(params?.landEvery, d.landEvery, 20, 240),
    landX: num(params?.landX, d.landX, 0, 1),
    faceX: num(params?.faceX, d.faceX, 0, 1),
    faceY: num(params?.faceY, d.faceY, 0, 1),
    faceR: num(params?.faceR, d.faceR, 0, 0.4),
  };
}
