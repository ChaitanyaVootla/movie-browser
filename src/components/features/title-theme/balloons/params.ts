/**
 * Authored params of the balloons skin (`layers.skin.params`, untyped) parsed
 * into typed, clamped values. Pure; never throws: a missing, non-numeric or
 * non-finite value takes the default.
 */

import type { SkinParams } from "../skin-params";

export interface BalloonsParams {
  /** 0.6..1.5 [1]: balloon size multiplier (the default bunch is ~24% of the hero's height). */
  size: number;
  /** 10..18 [16]: balloons in the bunch at load (the phone shows two fewer). */
  count: number;
  /** 0..2 [1]: how far the bunch sways in the breeze. */
  sway: number;
  /** -1 or 1 [1]: the side the bunch leans to from its knot (1 = right, into the seam). */
  side: number;
  /** 8..180 s [20, 40]: one balloon slips its knot every escapeMin..escapeMax seconds. */
  escapeMin: number;
  escapeMax: number;
  /**
   * Heads in the backdrop (shares of the image) and the radius kept clear round
   * each (a share of the picture's width): face, hair, glasses and ears; the
   * clothing below may be covered. Defaults: Russell, then Carl.
   */
  faceX: number;
  faceY: number;
  faceR: number;
  face2X: number;
  face2Y: number;
  face2R: number;
}

export const BALLOONS_DEFAULTS: BalloonsParams = {
  size: 1,
  count: 16,
  sway: 1,
  side: 1,
  escapeMin: 20,
  escapeMax: 40,
  faceX: 0.275,
  faceY: 0.62,
  faceR: 0.15,
  face2X: 0.6,
  face2Y: 0.3,
  face2R: 0.19,
};

function num(raw: number | string | undefined, fallback: number, min: number, max: number): number {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN;
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function parseBalloonsParams(params: SkinParams): BalloonsParams {
  const d = BALLOONS_DEFAULTS;
  const escapeMin = num(params?.escapeMin, d.escapeMin, 8, 180);
  const escapeMax = Math.max(escapeMin, num(params?.escapeMax, d.escapeMax, 8, 180));
  return {
    size: num(params?.size, d.size, 0.6, 1.5),
    count: Math.round(num(params?.count, d.count, 10, 18)),
    sway: num(params?.sway, d.sway, 0, 2),
    side: num(params?.side, d.side, -1, 1) < 0 ? -1 : 1,
    escapeMin,
    escapeMax,
    faceX: num(params?.faceX, d.faceX, 0, 1),
    faceY: num(params?.faceY, d.faceY, 0, 1),
    faceR: num(params?.faceR, d.faceR, 0, 0.4),
    face2X: num(params?.face2X, d.face2X, 0, 1),
    face2Y: num(params?.face2Y, d.face2Y, 0, 1),
    face2R: num(params?.face2R, d.face2R, 0, 0.4),
  };
}
